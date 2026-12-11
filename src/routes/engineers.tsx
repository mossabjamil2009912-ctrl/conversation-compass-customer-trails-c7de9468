import { createFileRoute } from '@tanstack/react-router';
import { ActsAdmin } from '@/components/ActsAdmin';

export const Route = createFileRoute('/engineers')({
  head: () => ({ meta: [
    { title: 'ACTES — بوابة المهندسين' },
    { name: 'description', content: 'بوابة مهندسي أكتس المعتمدين: الملفات المهنية والتخصصات والخبرات.' },
    { property: 'og:title', content: 'ACTES — بوابة المهندسين' },
    { property: 'og:description', content: 'ملفات المهندسين المعتمدين وتخصصاتهم وخبراتهم لدى أكتس.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: Engineers,
});

function Engineers() {
  return <main className="min-h-screen bg-background text-foreground"><ActsAdmin /></main>;
}