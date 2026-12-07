-- USE BM — Migration 006: Remover inserção anônima direta em order_inquiries
-- Consultas públicas passam exclusivamente pela Edge Function submit-inquiry com revalidação de preços e frete no servidor.

drop policy if exists "Public create order inquiry" on public.order_inquiries;
