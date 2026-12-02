import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";

interface MarkdownMessageProps {
  content: string;
}

function isSafeHref(href?: string): boolean {
  if (!href) return false;
  return (
    href.startsWith("https://") ||
    href.startsWith("http://") ||
    href.startsWith("/")
  );
}

const markdownComponents: Components = {
  h1: ({ children }) => (
    <h1 className="font-display mt-3.5 mb-1.5 text-base font-bold text-[#0B1A33] first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="font-display mt-3 mb-1.5 text-[15px] font-bold text-[#0B1A33] first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="font-display mt-2.5 mb-1 text-sm font-semibold text-[#0B1A33] first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="mb-2.5 text-left leading-[1.65] text-[#0B1A33] [overflow-wrap:anywhere] last:mb-0">
      {children}
    </p>
  ),
  strong: ({ children }) => (
    <strong className="font-semibold text-[#0B1A33]">{children}</strong>
  ),
  ul: ({ children }) => (
    <ul className="mb-2.5 list-disc space-y-1.5 pl-5 text-[#0B1A33] last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2.5 list-decimal space-y-1.5 pl-5 text-[#0B1A33] last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="text-left leading-[1.62] [overflow-wrap:anywhere]">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-2.5 border-l-2 border-[#0E4DA4] bg-[#F6F8FC] py-1.5 pl-3 pr-2.5 text-[13px] text-[#3B4D66]">
      {children}
    </blockquote>
  ),
  pre: ({ children }) => (
    <pre className="scrollbar-navy my-2.5 overflow-x-auto rounded-xl bg-[#0B1A33] p-3.5 text-xs text-[#F8FBFF]">
      {children}
    </pre>
  ),
  code: ({ className, children, ...props }) => {
    const isCodeBlock = Boolean(className && className.includes("language-"));
    if (isCodeBlock) {
      return (
        <code className="font-mono text-xs" {...props}>
          {children}
        </code>
      );
    }
    return (
      <code
        className="rounded bg-[#EEF3FA] px-1.5 py-0.5 font-mono text-[12px] text-[#0A3C82]"
        {...props}
      >
        {children}
      </code>
    );
  },
  table: ({ children }) => (
    <div className="my-2.5 overflow-x-auto rounded-xl border border-[#DCE4F0]">
      <table className="w-full border-collapse text-left text-xs">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-[#EEF3FA] text-[#0B1A33]">{children}</thead>
  ),
  th: ({ children }) => (
    <th className="border-b border-[#DCE4F0] px-3 py-2 font-semibold">{children}</th>
  ),
  td: ({ children }) => (
    <td className="border-b border-[#DCE4F0] px-3 py-2 text-[#3B4D66]">{children}</td>
  ),
  hr: () => <hr className="my-3.5 border-[#DCE4F0]" />,
  a: ({ href, children }) =>
    isSafeHref(href) ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#1D4ED8] underline hover:text-[#1E40AF]"
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
};

export function MarkdownMessage({ content }: MarkdownMessageProps) {
  return (
    <div className="min-w-0 break-words text-sm">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
        {content}
      </ReactMarkdown>
    </div>
  );
}
