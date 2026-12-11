import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/acts/')({
  beforeLoad: () => { throw redirect({ to: '/engineers', replace: true }); },
});