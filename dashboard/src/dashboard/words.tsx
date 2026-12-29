import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Mixed with the text colour, so it stays readable on black and on white.
const blue = "text-[color:color-mix(in_oklab,var(--link)_55%,var(--foreground))]";
export const quiet = "text-[color:var(--muted-foreground)]";
export const line = "border-[color:color-mix(in_oklab,var(--border)_12%,transparent)]";
export const link = `${blue} underline-offset-2 hover:underline`;

export function Code({ children }: { children: React.ReactNode }) {
  return <span className={`shrink-0 font-mono text-[11px] tabular-nums ${blue}`}>{children}</span>;
}

// Words in quotes are what people see on the screen, so they stand out.
export function Quoted({ children }: { children: string }) {
  return children.split(/("[^"]+"|`[^`]+`)/).map((part, i) =>
    i % 2 ? <span key={i} className="font-medium text-[color:var(--foreground)]">{part.replaceAll("`", "")}</span> : part);
}

// A panel is too narrow for a table, so each row becomes a short list.
export const tablesToLists = (md: string) => md.replace(/(?:^\|.*\|[ \t]*(?:\n|$)){3,}/gm, (table) => {
  const [head, , ...rows] = table.trim().split("\n").map((row) => row.trim().slice(1, -1).split("|").map((c) => c.trim()));
  return `${rows.map(([first, ...cells]) => `**${first.replaceAll("*", "")}**\n\n${cells.map((c, i) => `- ${head[i + 1]}: ${c}`).join("\n")}`).join("\n\n")}\n`;
});

export function Text({ children }: { children: string }) {
  return (
    <div className="text-xs-plus/relaxed [&_a]:text-[color:color-mix(in_oklab,var(--link)_55%,var(--foreground))] [&_a:hover]:underline [&_code]:font-mono [&_code]:text-[0.92em] [&_h1]:mt-5 [&_h1]:text-sm [&_h1]:font-semibold [&_h2]:mt-5 [&_h2]:mb-1 [&_h2]:text-sm [&_h2]:font-semibold [&_li]:mt-0.5 [&_ol]:list-decimal [&_ol]:pl-4 [&_p]:mt-2 [&_ul]:mt-1 [&_ul]:list-disc [&_ul]:pl-4 [&>*:first-child]:mt-0">
      <Markdown remarkPlugins={[remarkGfm]} components={{ a: ({ node: _, ...props }) => <a {...props} target="_blank" rel="noreferrer" /> }}>
        {tablesToLists(children)}
      </Markdown>
    </div>
  );
}
