import path from "node:path";

const workspaceBoundaries = {
  meta: { type: "problem", schema: [], messages: { boundary: "{{message}}" } },
  create(context) {
    const filename = context.filename.replaceAll("\\", "/");
    const currentApplication = filename.match(/\/apps\/([^/]+)\/src\//)?.[1];
    const currentPackage = filename.match(/\/packages\/([^/]+)\/src\//)?.[1];
    function inspect(node) {
      if (typeof node.source?.value !== "string") return;
      const source = node.source.value;
      const resolved = source.startsWith(".")
        ? path.resolve(path.dirname(filename), source).replaceAll("\\", "/")
        : source;
      const targetApplication = resolved.match(/\/apps\/([^/]+)\/src\//)?.[1];
      let message;
      if (
        targetApplication &&
        (currentPackage || targetApplication !== currentApplication)
      ) {
        message =
          "Applications cannot import another application's source; use a declared workspace package.";
      } else if (currentPackage && source.startsWith("@/")) {
        message =
          "Shared packages cannot depend on an application's private alias.";
      } else if (
        source === "@tabler/icons-react" &&
        currentPackage !== "icons"
      ) {
        message = "Only @eventorch/icons may import the icon vendor.";
      } else if (
        /\/primitives\/button$/.test(resolved) &&
        !filename.endsWith("/ui/src/components/action-button.tsx")
      ) {
        message =
          "Use ActionButton; its implementation owns the underlying button primitive.";
      }
      if (message)
        context.report({ node, messageId: "boundary", data: { message } });
    }
    return {
      ImportDeclaration: inspect,
      ExportNamedDeclaration: inspect,
      ExportAllDeclaration: inspect,
    };
  },
};

const applicationSources = {
  group: [
    "**/apps/**",
    "@eventorch/event-app/*",
    "@eventorch/planner",
    "@eventorch/portal",
    "@eventorch/vendor",
  ],
  message:
    "Applications are independent. Move genuinely shared code into a workspace package.",
};

const vendorIcons = {
  group: ["lucide-react", "iconsax-react"],
  message:
    "Use @eventorch/icons so the icon vendor stays behind one package interface.",
};

export default [
  {
    files: ["**/src/**/*.{ts,tsx,js,jsx}"],
    plugins: {
      architecture: { rules: { "workspace-boundaries": workspaceBoundaries } },
    },
    rules: {
      "architecture/workspace-boundaries": "error",
      "no-restricted-imports": [
        "error",
        { patterns: [applicationSources, vendorIcons] },
      ],
    },
  },
  {
    files: ["**/src/**/{config,schemas,types}/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            applicationSources,
            vendorIcons,
            {
              group: ["**/components/**", "**/hooks/**", "**/services/**"],
              message:
                "Contracts and configuration must not depend on rendering, workflow hooks or request services.",
            },
          ],
        },
      ],
    },
  },
];
