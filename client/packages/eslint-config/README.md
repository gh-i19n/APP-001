# `@eventorch/eslint-config`

Shared eslint configuration for the workspace.

The architecture rule keeps shadcn/Radix primitives private to
`@eventorch/ui`: reusable compositions in `client/packages/ui/src/components/`
consume the UI primitive implementation layer, while apps and other workspace
packages import only shared compositions. It also rejects primitive
re-exports and direct Radix imports outside that implementation layer.
