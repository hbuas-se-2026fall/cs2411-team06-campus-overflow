import ReactMarkdown from "react-markdown";

/**
 * 正文渲染：后端入库前已用 bleach 剥离 HTML 标签（X-03），
 * react-markdown 默认也不解析原始 HTML，因此这里不需要额外清洗。
 *
 * className 用于外层附加约束（如折叠预览的 line-clamp-3）：预览必须是渲染后的
 * 富文本而不是原文，否则 `**加粗**` 会原样露出星号。
 */

// AI 模型常把段落写成 <br> / <br/> / <br />，而 react-markdown 不解析原始 HTML，
// 这些标签会原样露在正文里（折叠预览尤其明显）。入库侧已统一转成换行，
// 这里再兜一层：历史数据与追问回复都可能带标签，渲染前一律换行。
const BR_TAG = /<br\s*\/?\s*>/gi;
// 其余标签直接去掉：Markdown 正文不该出现 HTML，留着只会露出尖括号
const OTHER_TAG = /<\/?[a-z][^>]*>/gi;

function toMarkdown(content: string): string {
  return content.replace(BR_TAG, "\n").replace(OTHER_TAG, "");
}

export function MarkdownBody({ content, className = "" }: { content: string; className?: string }) {
  return (
    <div className={`text-[15px] leading-[1.75] text-ink [&_a]:text-brand [&_a]:underline [&_code]:rounded-sm [&_code]:bg-panel [&_code]:px-1 [&_h1]:mb-3 [&_h1]:text-[20px] [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-semibold [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mb-3 [&_pre]:mb-3 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-panel [&_pre]:p-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 ${className}`}>
      <ReactMarkdown>{toMarkdown(content)}</ReactMarkdown>
    </div>
  );
}
