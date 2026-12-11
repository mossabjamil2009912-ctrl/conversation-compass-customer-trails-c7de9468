import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/acts_/join')({
  beforeLoad: () => { throw redirect({ to: '/engineers', replace: true }); },
});
