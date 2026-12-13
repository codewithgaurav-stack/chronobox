import * as acorn from "acorn";
import {
  BLOCKED_MODULES,
  BLOCKED_GLOBALS,
  BLOCKED_MEMBER_CALLS,
} from "./securityRules.js";

function isAlwaysTruthyLiteral(node) {
  if (!node) return true; // e.g. `for (;;)` has null test
  if (node.type === "Literal") {
    return Boolean(node.value);
  }
  return false;
}

function getMemberName(propertyNode, computed) {
  if (!propertyNode) return null;
  if (!computed && propertyNode.type === "Identifier") {
    return propertyNode.name;
  }
  if (propertyNode.type === "Literal" && typeof propertyNode.value === "string") {
    return propertyNode.value;
  }
  return null;
}

function walkAst(node, visitor) {
  if (!node || typeof node !== "object") return;

  if (typeof node.type === "string") {
    visitor(node);
  }

  for (const key of Object.keys(node)) {
    if (key === "loc" || key === "start" || key === "end") continue;
    const child = node[key];

    if (Array.isArray(child)) {
      for (const item of child) {
        walkAst(item, visitor);
      }
    } else if (child && typeof child.type === "string") {
      walkAst(child, visitor);
    }
  }
}

export function scanCode(sourceCode) {
  const violations = [];
  let ast;

  try {
    ast = acorn.parse(sourceCode, {
      ecmaVersion: "latest",
      sourceType: "module",
      locations: true,
    });
  } catch (err) {
    return {
      safe: false,
      violations: [
        {
          rule: "SYNTAX_ERROR",
          line: err.loc?.line ?? null,
          message: err.message,
        },
      ],
    };
  }

  walkAst(ast, (node) => {
    const line = node.loc?.start?.line ?? null;

    // 1. Block static ESM imports: import x from "child_process"
    if (node.type === "ImportDeclaration" && typeof node.source?.value === "string") {
      if (BLOCKED_MODULES.has(node.source.value)) {
        violations.push({
          rule: "BLOCKED_IMPORT",
          line,
          message: `Import of "${node.source.value}" is not allowed`,
        });
      }
    }

    // 2. Block dynamic import("fs")
    if (node.type === "ImportExpression" && node.source?.type === "Literal") {
      if (BLOCKED_MODULES.has(node.source.value)) {
        violations.push({
          rule: "BLOCKED_DYNAMIC_IMPORT",
          line,
          message: `Dynamic import of "${node.source.value}" is not allowed`,
        });
      }
    }

    // 3. Block require("child_process") and eval(...) / Function(...)
    if (node.type === "CallExpression") {
      if (node.callee.type === "Identifier") {
        const fnName = node.callee.name;

        if (fnName === "require") {
          const arg = node.arguments[0];
          if (arg?.type === "Literal" && BLOCKED_MODULES.has(arg.value)) {
            violations.push({
              rule: "BLOCKED_REQUIRE",
              line,
              message: `require("${arg.value}") is not allowed`,
            });
          } else if (!arg || arg.type !== "Literal") {
            violations.push({
              rule: "DYNAMIC_REQUIRE",
              line,
              message: "Dynamic require() calls are not allowed",
            });
          }
        }

        if (BLOCKED_GLOBALS.has(fnName)) {
          violations.push({
            rule: "BLOCKED_CALL",
            line,
            message: `Calling "${fnName}" is not allowed`,
          });
        }
      }
    }

    // 4. Block new Function(...)
    if (
      node.type === "NewExpression" &&
      node.callee.type === "Identifier" &&
      BLOCKED_GLOBALS.has(node.callee.name)
    ) {
      violations.push({
        rule: "BLOCKED_CONSTRUCTOR",
        line,
        message: `Constructing "${node.callee.name}" is not allowed`,
      });
    }

    // 5. Block direct access to process / global / prototype escapes
    if (node.type === "Identifier" && BLOCKED_GLOBALS.has(node.name)) {
      violations.push({
        rule: "BLOCKED_GLOBAL",
        line,
        message: `Access to "${node.name}" is restricted`,
      });
    }

    if (node.type === "MemberExpression") {
      const prop = getMemberName(node.property, node.computed);
      if (prop && BLOCKED_MEMBER_CALLS.has(prop)) {
        violations.push({
          rule: "PROTOTYPE_ACCESS",
          line,
          message: `Access to "${prop}" is blocked to prevent sandbox escape`,
        });
      }
    }

    // 6. Flag obvious infinite loops: while (true), do {} while (true), for (;;)
    if (
      (node.type === "WhileStatement" ||
        node.type === "DoWhileStatement" ||
        node.type === "ForStatement") &&
      isAlwaysTruthyLiteral(node.test)
    ) {
      violations.push({
        rule: "INFINITE_LOOP",
        line,
        message: `Unbounded ${node.type} detected`,
      });
    }
  });

  return {
    safe: violations.length === 0,
    violations,
  };
}