// ---------------------------------------------------------------------------
// Typed navigation route factories
// Usage: router.push(routes.admin.employees.list())
//        <Link href={routes.admin.employees.detail(id)} />
// ---------------------------------------------------------------------------
export const routes = {
  root: () => '/',
  auth: {
    login: () => '/login',
    register: () => '/register',
  },
};
