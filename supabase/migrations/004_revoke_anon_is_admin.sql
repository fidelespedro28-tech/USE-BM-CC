-- USE BM — Migration 004: Revogar EXECUTE de is_admin() para public e anon
revoke all on function public.is_admin() from public;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;
