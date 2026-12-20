import Link from "next/link";

export interface FaqItem {
  question: string;
  answer: string;
}

export interface RelatedTool {
  href: string;
  title: string;
  description: string;
}

interface ToolSeoSectionProps {
  toolName: string;
  heading: string;
  summary: string;
  steps: string[];
  faqs: FaqItem[];
  relatedTools: RelatedTool[];
}

export default function ToolSeoSection({
  toolName,
  heading,
  summary,
  steps,
  faqs,
  relatedTools,
}: ToolSeoSectionProps) {
  const faqJsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };

  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-12 text-zinc-800 dark:text-zinc-200">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="border-t border-zinc-200 pt-10 dark:border-zinc-800">
        <h2 className="text-2xl font-bold tracking-tight">{heading}</h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
          {summary}
        </p>

        <h3 className="mt-8 text-lg font-semibold">
          How to use {toolName} offline
        </h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
          {steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>

        <h3 className="mt-8 text-lg font-semibold">
          Frequently Asked Questions
        </h3>
        <div className="mt-3 space-y-4">
          {faqs.map((faq, i) => (
            <details
              key={i}
              className="rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
            >
              <summary className="cursor-pointer font-medium">
                {faq.question}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>

        <h3 className="mt-10 text-lg font-semibold">Related Offline PDF Tools</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {relatedTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="rounded-lg border border-zinc-200 p-3 transition hover:border-zinc-400 dark:border-zinc-800 dark:hover:border-zinc-600"
            >
              <div className="font-medium">{tool.title}</div>
              <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {tool.description}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
