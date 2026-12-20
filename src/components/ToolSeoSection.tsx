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
    <section className="mx-auto w-full max-w-4xl px-4 py-14 text-zinc-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />

      <div className="border-t border-zinc-200 pt-10">
        <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
          {heading}
        </h2>
        <p className="mt-3 text-base leading-relaxed text-zinc-600">
          {summary}
        </p>

        <h3 className="mt-8 text-lg font-semibold text-zinc-900">
          How to use {toolName} offline
        </h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-zinc-600">
          {steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>

        <h3 className="mt-8 text-lg font-semibold text-zinc-900">
          Frequently Asked Questions
        </h3>
        <div className="mt-3 space-y-3">
          {faqs.map((faq, i) => (
            <details
              key={i}
              className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
            >
              <summary className="cursor-pointer font-medium text-zinc-900">
                {faq.question}
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>

        <h3 className="mt-10 text-lg font-semibold text-zinc-900">
          Related Offline PDF Tools
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {relatedTools.map((tool) => (
            <Link
              key={tool.href}
              href={tool.href}
              className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm transition hover:border-emerald-400 hover:shadow-md"
            >
              <div className="font-semibold text-zinc-900">{tool.title}</div>
              <div className="mt-1 text-xs text-zinc-500">
                {tool.description}
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
