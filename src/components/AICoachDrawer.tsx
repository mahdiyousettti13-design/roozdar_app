import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {createPortal} from 'react-dom';
import {AnimatePresence, motion} from 'motion/react';
import {
  Activity,
  AlertCircle,
  Bot,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  History,
  Loader2,
  MessageSquarePlus,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  DayRecord,
  GamificationState,
  NumeralSystem,
  RoutineItem,
} from '../types';
import {formatDigits, formatShortPersianDate} from '../lib/jalali';
import {registerBackHandler} from '../lib/native';
import {useOnlineStatus} from '../lib/network';
import {
  AIBenchmarkResult,
  AIChatConversation,
  AIChatMessage,
  AICoachConfig,
  AIPinnedModelEntry,
  AIProposedAction,
  AI_PERSONA_OPTIONS,
  AI_QUICK_PROMPTS,
  benchmarkAIModel,
  benchmarkModelsList,
  buildAIContext,
  createNewConversation,
  getActiveAIConnection,
  getBenchmarkCache,
  getPinnedModelEntries,
  isAIConfigReady,
  loadAIConversations,
  makeModelEntryKey,
  sanitizeMessageForDisplay,
  saveAIConversations,
  selectActiveModel,
  sendAIChatRequest,
  subscribeBenchmarkCache,
} from '../lib/aiCoach';
import {
  AICoachSettingsCard,
  formatLatencyFa,
  formatSpeedFa,
  getBenchmarkStatusStyle,
} from './AICoachSettingsCard';

export interface AIActionExecutionResult {
  ok: boolean;
  note: string;
}

interface AICoachDrawerProps {
  open: boolean;
  onClose: () => void;
  config: AICoachConfig;
  onUpdateConfig: (next: AICoachConfig) => void;
  todayKey: string;
  days: Record<string, DayRecord>;
  routines: RoutineItem[];
  gamification: GamificationState;
  settings: AppSettings;
  onExecuteAction: (action: AIProposedAction) => AIActionExecutionResult;
}

type DrawerSubView = 'chat' | 'settings' | 'history';

// --- Complete Pure-React RTL Persian Markdown Renderer (Tables, Blockquotes, HR, Code, BiDi-Safe) ---

function renderInlineMarkdown(text: string, num: NumeralSystem, depth = 0): React.ReactNode[] {
  if (!text) return [];
  // Match inline code, bold (**...** or __...__), strikethrough (~~...~~), italic (*...*),
  // markdown links [label](https://...), dates, 24h times, signed/percent numbers, ratios
  const tokenRegex =
    /(`[^`\n]+`|\*\*[^*\n]+?\*\*|__[^_\n]+?__|~~[^~\n]+?~~|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|(?<!\*)\*(?!\s)[^*\n]+?(?<!\s)\*(?!\*)|\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}:\d{2}\b|[+-][\d۰-۹]+%?|[\d۰-۹]+%|[\d۰-۹]+\/[\d۰-۹]+)/g;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <React.Fragment key={`t_${keyIdx++}`}>
          {formatDigits(text.slice(lastIndex, match.index), num)}
        </React.Fragment>
      );
    }

    const tok = match[0];
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      nodes.push(
        <code
          key={`c_${keyIdx++}`}
          dir="ltr"
          className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] text-[var(--text-primary)] text-[11px] font-mono"
          style={{unicodeBidi: 'isolate'}}
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else if (
      ((tok.startsWith('**') && tok.endsWith('**')) ||
        (tok.startsWith('__') && tok.endsWith('__'))) &&
      tok.length > 4
    ) {
      const inner = tok.slice(2, -2);
      nodes.push(
        <strong key={`b_${keyIdx++}`} className="font-extrabold text-[var(--text-primary)]">
          {depth < 2 ? renderInlineMarkdown(inner, num, depth + 1) : formatDigits(inner, num)}
        </strong>
      );
    } else if (tok.startsWith('~~') && tok.endsWith('~~') && tok.length > 4) {
      const inner = tok.slice(2, -2);
      nodes.push(
        <del key={`d_${keyIdx++}`} className="opacity-70 line-through">
          {formatDigits(inner, num)}
        </del>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      const inner = tok.slice(1, -1);
      nodes.push(
        <em key={`i_${keyIdx++}`} className="italic text-[var(--text-secondary)]">
          {formatDigits(inner, num)}
        </em>
      );
    } else if (tok.startsWith('[')) {
      const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(tok);
      if (linkMatch) {
        nodes.push(
          <a
            key={`a_${keyIdx++}`}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-[var(--accent)] text-[var(--accent)] font-bold break-all"
          >
            {formatDigits(linkMatch[1], num)}
          </a>
        );
      } else {
        nodes.push(<React.Fragment key={`raw_${keyIdx++}`}>{formatDigits(tok, num)}</React.Fragment>);
      }
    } else {
      // Dates, 24h times, signed numbers, percentages, ratios — isolate BiDi cleanly
      nodes.push(
        <span
          key={`num_${keyIdx++}`}
          dir="ltr"
          className="inline-block font-bold tabular-nums"
          style={{unicodeBidi: 'isolate'}}
        >
          {formatDigits(tok, num)}
        </span>
      );
    }

    lastIndex = match.index + tok.length;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <React.Fragment key={`tail_${keyIdx++}`}>
        {formatDigits(text.slice(lastIndex), num)}
      </React.Fragment>
    );
  }

  return nodes;
}

type MarkdownBlock =
  | {kind: 'h'; level: number; text: string}
  | {kind: 'hr'}
  | {kind: 'blockquote'; lines: string[]}
  | {kind: 'code'; lang: string; code: string}
  | {kind: 'table'; headers: string[]; rows: string[][]}
  | {kind: 'ul'; items: string[]}
  | {kind: 'ol'; items: string[]}
  | {kind: 'p'; text: string};

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const normalized = trimmed.replace(/^\|/, '').replace(/\|$/, '').trim();
  if (!normalized) return false;
  const cells = normalized.split('|').map((c) => c.trim());
  return cells.length >= 1 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function splitTableRow(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
  return trimmed.split('|').map((c) => c.trim());
}

function isHorizontalRuleLine(line: string): boolean {
  const t = line.trim();
  return /^(?:[-*_]\s*){3,}$/.test(t);
}

function isBlockStart(lines: string[], idx: number): boolean {
  const line = lines[idx]?.trim() ?? '';
  if (!line) return true;
  if (line.startsWith('```')) return true;
  if (/^#{1,4}\s+/.test(line)) return true;
  if (isHorizontalRuleLine(line)) return true;
  if (/^>\s?/.test(line)) return true;
  if (/^[-*•]\s+/.test(line)) return true;
  if (/^[\d۰-۹]+[.)]\s+/.test(line)) return true;
  if (line.includes('|') && idx + 1 < lines.length && isTableSeparatorLine(lines[idx + 1])) {
    return true;
  }
  return false;
}

const MarkdownMessage: React.FC<{content: string; num: NumeralSystem}> = React.memo(
  ({content, num}) => {
    const blocks = useMemo<MarkdownBlock[]>(() => {
      // Always sanitize on render so both live messages and legacy localStorage history are 100% clean
      const sanitized = sanitizeMessageForDisplay(content);
      const lines = sanitized.split(/\r?\n/);
      const out: MarkdownBlock[] = [];

      let i = 0;
      while (i < lines.length) {
        const rawLine = lines[i];
        const line = rawLine.trim();
        if (!line) {
          i++;
          continue;
        }

        // 1. Fenced Code Block ```...```
        if (line.startsWith('```')) {
          const lang = line.slice(3).trim();
          const codeLines: string[] = [];
          i++;
          while (i < lines.length && !lines[i].trim().startsWith('```')) {
            codeLines.push(lines[i]);
            i++;
          }
          if (i < lines.length && lines[i].trim().startsWith('```')) {
            i++;
          }
          out.push({kind: 'code', lang, code: codeLines.join('\n')});
          continue;
        }

        // 2. Markdown Table (header line with | followed by |---|---| separator)
        if (line.includes('|') && i + 1 < lines.length && isTableSeparatorLine(lines[i + 1])) {
          const headers = splitTableRow(line);
          i += 2; // Skip header & separator
          const rows: string[][] = [];
          while (i < lines.length) {
            const rowLine = lines[i].trim();
            if (!rowLine || !rowLine.includes('|') || isHorizontalRuleLine(rowLine)) break;
            const cells = splitTableRow(rowLine);
            // Pad or align cells with header length
            while (cells.length < headers.length) cells.push('');
            rows.push(cells.slice(0, Math.max(headers.length, cells.length)));
            i++;
          }
          out.push({kind: 'table', headers, rows});
          continue;
        }

        // 3. Horizontal Rule (---, ***, ___)
        if (isHorizontalRuleLine(line)) {
          out.push({kind: 'hr'});
          i++;
          continue;
        }

        // 4. Headings (# to ####)
        const hMatch = /^(#{1,4})\s+(.+)$/.exec(line);
        if (hMatch) {
          out.push({kind: 'h', level: hMatch[1].length, text: hMatch[2].trim()});
          i++;
          continue;
        }

        // 5. Blockquote (> ...)
        if (/^>\s?/.test(line)) {
          const qLines: string[] = [];
          while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
            qLines.push(lines[i].trim().replace(/^>\s?/, ''));
            i++;
          }
          out.push({kind: 'blockquote', lines: qLines});
          continue;
        }

        // 6. Unordered List (- / * / •)
        if (/^[-*•]\s+/.test(line)) {
          const items: string[] = [];
          while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
            items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
            i++;
          }
          out.push({kind: 'ul', items});
          continue;
        }

        // 7. Ordered List (1. / ۱) )
        if (/^[\d۰-۹]+[.)]\s+/.test(line)) {
          const items: string[] = [];
          while (i < lines.length && /^[\d۰-۹]+[.)]\s+/.test(lines[i].trim())) {
            items.push(lines[i].trim().replace(/^[\d۰-۹]+[.)]\s+/, ''));
            i++;
          }
          out.push({kind: 'ol', items});
          continue;
        }

        // 8. Paragraph
        const pLines: string[] = [line];
        i++;
        while (i < lines.length && !isBlockStart(lines, i)) {
          pLines.push(lines[i].trim());
          i++;
        }
        out.push({kind: 'p', text: pLines.join('\n')});
      }
      return out;
    }, [content]);

    return (
      <div dir="rtl" className="space-y-2 text-[13px] leading-relaxed text-[var(--text-primary)]">
        {blocks.map((b, idx) => {
          if (b.kind === 'hr') {
            return (
              <hr
                key={idx}
                className="my-2.5 border-0 border-t border-[var(--border-strong)]/80"
              />
            );
          }

          if (b.kind === 'h') {
            return (
              <div
                key={idx}
                className={
                  b.level === 1
                    ? 'text-[14.5px] font-black text-[var(--text-primary)] pt-1.5 pb-0.5 border-b border-[var(--border-subtle)]'
                    : b.level === 2
                    ? 'text-[13.5px] font-extrabold text-[var(--text-primary)] pt-1'
                    : 'text-[13px] font-extrabold text-[var(--accent)] pt-0.5'
                }
              >
                {renderInlineMarkdown(b.text, num)}
              </div>
            );
          }

          if (b.kind === 'blockquote') {
            return (
              <blockquote
                key={idx}
                dir="rtl"
                className="my-1.5 pr-3 pl-2.5 py-2 rounded-l-xl rounded-r-sm border-r-2 border-[var(--accent)] bg-[var(--accent-soft)]/50 text-[12.5px] text-[var(--text-secondary)] space-y-1"
              >
                {b.lines.map((ql, qi) => (
                  <p key={qi} className="leading-relaxed">
                    {renderInlineMarkdown(ql, num)}
                  </p>
                ))}
              </blockquote>
            );
          }

          if (b.kind === 'table') {
            return (
              <div
                key={idx}
                className="my-2 overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/55"
              >
                <table
                  dir="rtl"
                  className="w-full min-w-[240px] text-right border-collapse text-[12px]"
                >
                  <thead className="bg-[var(--bg-surface-muted)]/95 border-b border-[var(--border-strong)]">
                    <tr>
                      {b.headers.map((hCell, hi) => (
                        <th
                          key={hi}
                          className="px-2.5 py-2 font-extrabold text-[var(--text-primary)] whitespace-nowrap"
                        >
                          {renderInlineMarkdown(hCell, num)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {b.rows.map((row, ri) => (
                      <tr
                        key={ri}
                        className={ri % 2 === 1 ? 'bg-[var(--bg-surface-muted)]/35' : ''}
                      >
                        {row.map((cell, ci) => (
                          <td
                            key={ci}
                            className="px-2.5 py-2 text-[var(--text-secondary)] align-top leading-snug"
                          >
                            {renderInlineMarkdown(cell, num)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (b.kind === 'code') {
            return (
              <pre
                key={idx}
                dir="ltr"
                className="my-1.5 p-2.5 rounded-xl bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] overflow-x-auto text-[11px] font-mono text-[var(--text-primary)] leading-relaxed text-left"
              >
                <code>{b.code}</code>
              </pre>
            );
          }

          if (b.kind === 'ul') {
            return (
              <ul key={idx} className="space-y-1 pr-4 list-disc marker:text-[var(--accent)]">
                {b.items.map((item, j) => (
                  <li key={j} className="text-[13px] leading-relaxed">
                    {renderInlineMarkdown(item, num)}
                  </li>
                ))}
              </ul>
            );
          }

          if (b.kind === 'ol') {
            return (
              <ol
                key={idx}
                className="space-y-1 pr-4 list-decimal marker:text-[var(--accent)] marker:font-bold"
              >
                {b.items.map((item, j) => (
                  <li key={j} className="text-[13px] leading-relaxed">
                    {renderInlineMarkdown(item, num)}
                  </li>
                ))}
              </ol>
            );
          }

          return (
            <p key={idx} className="whitespace-pre-line leading-relaxed">
              {renderInlineMarkdown(b.text, num)}
            </p>
          );
        })}
      </div>
    );
  }
);
MarkdownMessage.displayName = 'MarkdownMessage';

// --- Zero-Rerender Direct-DOM Streaming Bubble (Instant 60fps Updates, Zero Parent Re-renders) ---

interface StreamPreviewState {
  content: string;
  isThinking: boolean;
}

interface StreamingBubbleHandle {
  update: (next: StreamPreviewState) => void;
  reset: () => void;
}

const StreamingMessageBubble = React.memo(
  forwardRef<
    StreamingBubbleHandle,
    {
      active: boolean;
      num: NumeralSystem;
      onContentUpdated?: () => void;
    }
  >(({active, num, onContentUpdated}, ref) => {
    // Only two coarse booleans live in React state so text tokens NEVER trigger React re-renders
    const [hasText, setHasText] = useState(false);
    const [isThinking, setIsThinking] = useState(true);

    const textSpanRef = useRef<HTMLSpanElement | null>(null);
    const latestFormattedRef = useRef('');
    const numRef = useRef(num);
    numRef.current = num;
    const onUpdatedRef = useRef(onContentUpdated);
    onUpdatedRef.current = onContentUpdated;

    // Immediately populate textContent on the single render when transitioning from thinking -> visible text
    useLayoutEffect(() => {
      if (hasText && textSpanRef.current) {
        textSpanRef.current.textContent = latestFormattedRef.current;
        onUpdatedRef.current?.();
      }
    }, [hasText]);

    useImperativeHandle(
      ref,
      () => ({
        update: (next) => {
          const nextHasText = next.content.length > 0;
          if (nextHasText) {
            const formatted =
              numRef.current === 'fa' ? formatDigits(next.content, 'fa') : next.content;
            if (formatted !== latestFormattedRef.current) {
              latestFormattedRef.current = formatted;
              if (textSpanRef.current) {
                textSpanRef.current.textContent = formatted;
                // Snap scroll AFTER DOM textContent mutation so scrollHeight is immediately accurate
                onUpdatedRef.current?.();
              }
            }
          } else {
            latestFormattedRef.current = '';
          }

          setHasText((prev) => (prev === nextHasText ? prev : nextHasText));
          setIsThinking((prev) => (prev === next.isThinking ? prev : next.isThinking));
        },
        reset: () => {
          latestFormattedRef.current = '';
          if (textSpanRef.current) {
            textSpanRef.current.textContent = '';
          }
          setHasText(false);
          setIsThinking(true);
        },
      }),
      []
    );

    if (!active) return null;

    return (
      <div className="flex flex-col items-end" style={{contain: 'layout style'}}>
        {hasText ? (
          <div className="max-w-[92%] rounded-2xl rounded-tl-md px-3.5 py-2.5 bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] space-y-1.5">
            <div
              dir="rtl"
              className="text-[13px] leading-relaxed text-[var(--text-primary)] whitespace-pre-wrap break-words"
            >
              <span ref={textSpanRef} />
              <span
                aria-hidden="true"
                className="inline-block w-1.5 h-3.5 mr-1 align-middle rounded-sm bg-[var(--accent)] animate-pulse"
              />
            </div>
            {isThinking && (
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--accent)] pt-0.5">
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                <span>در حال تحلیل داده‌ها و تفکر...</span>
              </div>
            )}
          </div>
        ) : (
          <div className="px-3.5 py-2.5 rounded-2xl rounded-tl-md bg-[var(--bg-surface-muted)] border border-[var(--border-subtle)] inline-flex items-center gap-2 text-xs font-bold text-[var(--text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)] shrink-0" />
            <span>در حال تحلیل داده‌ها و تفکر...</span>
          </div>
        )}
      </div>
    );
  })
);
StreamingMessageBubble.displayName = 'StreamingMessageBubble';

// --- Memoized Historical Message List (Never Re-renders During Live Streaming or Typing) ---

interface ChatMessageListProps {
  messages: AIChatMessage[];
  num: NumeralSystem;
  sending: boolean;
  isOnline: boolean;
  onOpenSettings: () => void;
  onRetryPrompt: (prompt: string) => void;
  onRunSingleAction: (messageId: string, action: AIProposedAction) => void;
  onRunAllActions: (messageId: string, actions: AIProposedAction[]) => void;
}

const ChatMessageList: React.FC<ChatMessageListProps> = React.memo(
  ({
    messages,
    num,
    sending,
    isOnline,
    onOpenSettings,
    onRetryPrompt,
    onRunSingleAction,
    onRunAllActions,
  }) => {
    return (
      <>
        {messages.map((msg, idx) => {
          const isUser = msg.role === 'user';
          const pendingActions = msg.actions?.filter((a) => a.status !== 'applied') ?? [];
          let retryPrompt: string | null = null;
          if (msg.isError) {
            for (let back = idx - 1; back >= 0; back--) {
              if (messages[back]?.role === 'user' && messages[back].content.trim()) {
                retryPrompt = messages[back].content.trim();
                break;
              }
            }
          }

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 ${
                  isUser
                    ? 'btn-accent-grad text-white rounded-tr-md'
                    : msg.isError
                    ? 'bg-rose-500/12 border border-rose-500/35 text-rose-700 dark:text-rose-300 rounded-tl-md'
                    : 'glass-inset border border-[var(--border-subtle)] rounded-tl-md'
                }`}
              >
                {isUser ? (
                  <p className="text-[13px] font-semibold leading-relaxed whitespace-pre-line">
                    {formatDigits(msg.content, num)}
                  </p>
                ) : msg.isError ? (
                  <div className="flex items-start gap-2 text-xs font-bold leading-relaxed">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <div className="space-y-2">
                      <div>{msg.content}</div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {retryPrompt && (
                          <button
                            type="button"
                            disabled={sending || !isOnline}
                            onClick={() => onRetryPrompt(retryPrompt!)}
                            className="min-h-[32px] px-2.5 rounded-lg bg-[var(--accent)] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>تلاش مجدد</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="min-h-[32px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-[11px] font-extrabold cursor-pointer transition-colors"
                        >
                          بررسی تنظیمات API
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <MarkdownMessage content={msg.content} num={num} />
                )}
              </div>

              {/* Executable AI Action Cards */}
              {!isUser && msg.actions && msg.actions.length > 0 && (
                <div className="mt-2 w-full max-w-[94%] rounded-2xl app-card p-3 space-y-2 border border-[var(--border-strong)]">
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--border-subtle)]">
                    <div className="text-[11.5px] font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      <span>
                        {formatDigits(`عملیات‌های آماده اجرا (${msg.actions.length})`, num)}
                      </span>
                    </div>

                    {pendingActions.length >= 2 && (
                      <button
                        type="button"
                        onClick={() => onRunAllActions(msg.id, msg.actions!)}
                        className="min-h-[32px] px-2.5 app-control btn-accent-grad text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        <span>اجرای همه</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    {msg.actions.map((act) => {
                      const applied = act.status === 'applied';
                      const failed = act.status === 'failed';
                      return (
                        <div
                          key={act.id}
                          className="p-2.5 rounded-xl glass-inset flex items-center justify-between gap-2.5"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="text-xs font-bold text-[var(--text-primary)] leading-snug">
                              {formatDigits(act.label, num)}
                            </div>
                            {act.resultNote && (
                              <div
                                className={`text-[10.5px] font-semibold ${
                                  failed
                                    ? 'text-rose-500'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }`}
                              >
                                {formatDigits(act.resultNote, num)}
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            disabled={applied}
                            onClick={() => onRunSingleAction(msg.id, act)}
                            className={`min-h-[34px] px-3 app-control text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 whitespace-nowrap transition-colors ${
                              applied
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-default'
                                : 'btn-accent-grad cursor-pointer'
                            }`}
                          >
                            {applied ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>اجرا شد</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" />
                                <span>{failed ? 'تلاش مجدد' : 'اجرا'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <span className="mt-1 px-1 text-[10px] text-[var(--text-muted)] tabular-nums inline-flex items-center gap-1">
                <Clock className="h-2.5 w-2.5" />
                <span dir="ltr" style={{unicodeBidi: 'isolate'}}>
                  {formatDigits(
                    new Date(msg.createdAt).toLocaleTimeString('en-GB', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                    num
                  )}
                </span>
              </span>
            </div>
          );
        })}
      </>
    );
  }
);
ChatMessageList.displayName = 'ChatMessageList';

export const AICoachDrawer: React.FC<AICoachDrawerProps> = ({
  open,
  onClose,
  config,
  onUpdateConfig,
  todayKey,
  days,
  routines,
  gamification,
  settings,
  onExecuteAction,
}) => {
  const num = settings.numeralSystem;
  const isOnline = useOnlineStatus();
  const [subView, setSubView] = useState<DrawerSubView>('chat');
  const [conversations, setConversations] = useState<AIChatConversation[]>(() =>
    loadAIConversations()
  );
  const [activeConvId, setActiveConvId] = useState<string | null>(() => {
    const existing = loadAIConversations();
    return existing[0]?.id ?? null;
  });
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);

  // Quick Model Switcher & Live Benchmark inside Chat Header
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [benchmarks, setBenchmarks] = useState<Record<string, AIBenchmarkResult>>(() =>
    getBenchmarkCache()
  );
  const [testingKeys, setTestingKeys] = useState<Record<string, boolean>>({});
  const [testingAll, setTestingAll] = useState(false);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const benchAbortRef = useRef<AbortController | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const streamingBubbleRef = useRef<StreamingBubbleHandle | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-expand RTL chat composer height cleanly (1 line -> ~4-5 lines cap, then vertical scroll)
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (!inputText) {
      el.style.height = '';
      el.style.overflowY = 'hidden';
      return;
    }
    el.style.height = 'auto';
    const maxHeightPx = 128;
    const nextHeight = Math.min(el.scrollHeight, maxHeightPx);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > maxHeightPx ? 'auto' : 'hidden';
  }, [inputText, open, subView]);

  const configReady = isAIConfigReady(config);
  const activeConn = useMemo(() => getActiveAIConnection(config), [config]);
  const pinnedEntries = useMemo(() => getPinnedModelEntries(config), [config]);

  const activeEntryKey = activeConn.providerId && activeConn.model
    ? makeModelEntryKey(activeConn.providerId, activeConn.model)
    : '';
  const activeBenchmark = activeEntryKey ? benchmarks[activeEntryKey] : undefined;

  const fastestHealthyKey = useMemo(() => {
    let bestKey: string | null = null;
    let bestTtft = Infinity;
    for (const entry of pinnedEntries) {
      const r = benchmarks[entry.key];
      if (r && r.ok && r.ttftMs !== null && r.ttftMs < bestTtft) {
        bestTtft = r.ttftMs;
        bestKey = entry.key;
      }
    }
    return bestKey;
  }, [pinnedEntries, benchmarks]);

  useEffect(() => {
    return subscribeBenchmarkCache(() => {
      setBenchmarks(getBenchmarkCache());
    });
  }, []);

  // Close Quick Model Switcher when clicking outside
  useEffect(() => {
    if (!switcherOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    return () => window.removeEventListener('mousedown', onPointerDown);
  }, [switcherOpen]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConvId) ?? null,
    [conversations, activeConvId]
  );

  const persistConversations = useCallback((next: AIChatConversation[]) => {
    setConversations(next);
    saveAIConversations(next);
  }, []);

  // Refresh conversations from localStorage when opened (e.g. if user cleared app data)
  useEffect(() => {
    if (!open) return;
    const loaded = loadAIConversations();
    setConversations(loaded);
    setActiveConvId((prev) =>
      prev && loaded.some((c) => c.id === prev) ? prev : loaded[0]?.id ?? null
    );
    setSubView('chat');
    setSwitcherOpen(false);
  }, [open]);

  // Register Android hardware Back button handler (closes switcher -> sub-view -> drawer)
  useEffect(() => {
    if (!open) return;
    return registerBackHandler(() => {
      if (switcherOpen) {
        setSwitcherOpen(false);
      } else if (subView !== 'chat') {
        setSubView('chat');
      } else {
        onClose();
      }
    });
  }, [open, switcherOpen, subView, onClose]);

  // Escape key closes switcher -> sub-view -> drawer
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (switcherOpen) setSwitcherOpen(false);
        else if (subView !== 'chat') setSubView('chat');
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, switcherOpen, subView, onClose]);

  const scrollStreamToBottomIfNear = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom <= 160) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  const handleOpenSettingsSubView = useCallback(() => {
    setSubView('settings');
  }, []);

  // Auto-scroll chat when opening, switching conversation, or finalizing a message
  useEffect(() => {
    if (!open || subView !== 'chat') return;
    const rafId = window.requestAnimationFrame(() => {
      scrollEndRef.current?.scrollIntoView({
        behavior: settings.performanceMode ? 'auto' : 'smooth',
      });
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [
    open,
    subView,
    activeConversation?.messages.length,
    sending,
    settings.performanceMode,
  ]);

  // Abort any in-flight chat or benchmark request when unmounting
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      benchAbortRef.current?.abort();
    };
  }, []);

  const handleSwitchModel = useCallback(
    (entry: AIPinnedModelEntry) => {
      onUpdateConfig(selectActiveModel(config, entry.providerId, entry.model));
      setSwitcherOpen(false);
    },
    [config, onUpdateConfig]
  );

  const handleBenchmarkSingleInSwitcher = useCallback(
    async (entry: AIPinnedModelEntry) => {
      if (testingKeys[entry.key] || !isOnline) return;
      setTestingKeys((prev) => ({...prev, [entry.key]: true}));
      try {
        await benchmarkAIModel(entry);
      } finally {
        setTestingKeys((prev) => ({...prev, [entry.key]: false}));
      }
    },
    [testingKeys, isOnline]
  );

  const handleBenchmarkAllInSwitcher = useCallback(async () => {
    if (testingAll) {
      benchAbortRef.current?.abort();
      benchAbortRef.current = null;
      setTestingAll(false);
      setTestingKeys({});
      return;
    }
    if (!isOnline) return;
    const testable = pinnedEntries.filter((e) => e.baseUrl && e.apiKey && e.model);
    if (testable.length === 0) return;

    const controller = new AbortController();
    benchAbortRef.current = controller;
    setTestingAll(true);

    const markAll: Record<string, boolean> = {};
    testable.forEach((e) => {
      markAll[e.key] = true;
    });
    setTestingKeys(markAll);

    try {
      await benchmarkModelsList(
        testable,
        (result) => {
          setTestingKeys((prev) => ({...prev, [result.key]: false}));
        },
        controller.signal
      );
    } finally {
      benchAbortRef.current = null;
      setTestingAll(false);
      setTestingKeys({});
    }
  }, [testingAll, pinnedEntries, isOnline]);

  const handleNewChat = useCallback(() => {
    abortRef.current?.abort();
    setSending(false);
    streamingBubbleRef.current?.reset();
    setActiveConvId(null);
    setSubView('chat');
    setInputText('');
  }, []);

  const handleClearAllHistory = useCallback(() => {
    abortRef.current?.abort();
    setSending(false);
    streamingBubbleRef.current?.reset();
    persistConversations([]);
    setActiveConvId(null);
    setSubView('chat');
  }, [persistConversations]);

  const handleDeleteConversation = useCallback(
    (convId: string) => {
      const next = conversations.filter((c) => c.id !== convId);
      persistConversations(next);
      if (activeConvId === convId) {
        setActiveConvId(next[0]?.id ?? null);
      }
    },
    [conversations, activeConvId, persistConversations]
  );

  const handleStopSending = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
    streamingBubbleRef.current?.reset();
  }, []);

  const handleSend = useCallback(
    async (promptOverride?: string) => {
      const raw = (promptOverride ?? inputText).trim();
      if (!raw || sending) return;

      if (!isOnline) {
        return;
      }

      if (!isAIConfigReady(config)) {
        setSubView('settings');
        return;
      }

      if (!promptOverride) {
        setInputText('');
      }
      setSubView('chat');

      const userMsg: AIChatMessage = {
        id: `msg_u_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        role: 'user',
        content: raw,
        createdAt: Date.now(),
      };

      let targetConv = activeConversation;
      let nextConvs: AIChatConversation[];

      if (!targetConv) {
        targetConv = createNewConversation(raw);
        targetConv = {
          ...targetConv,
          messages: [userMsg],
          updatedAt: Date.now(),
        };
        nextConvs = [targetConv, ...conversations];
        setActiveConvId(targetConv.id);
      } else {
        targetConv = {
          ...targetConv,
          title:
            targetConv.messages.length === 0 ? raw.slice(0, 42) : targetConv.title,
          messages: [...targetConv.messages, userMsg],
          updatedAt: Date.now(),
        };
        nextConvs = [
          targetConv,
          ...conversations.filter((c) => c.id !== targetConv!.id),
        ];
      }

      persistConversations(nextConvs);
      streamingBubbleRef.current?.reset();
      setSending(true);

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const systemPrompt = buildAIContext({
          todayKey,
          days,
          routines,
          gamification,
          settings,
          config,
        });

        const response = await sendAIChatRequest({
          config,
          systemPrompt,
          history: targetConv.messages,
          signal: controller.signal,
          onStreamUpdate: (partial) => {
            streamingBubbleRef.current?.update({
              content: partial.content,
              isThinking: partial.isThinking,
            });
          },
        });

        const assistantMsg: AIChatMessage = {
          id: `msg_a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: sanitizeMessageForDisplay(response.content),
          actions: response.actions.length > 0 ? response.actions : undefined,
          createdAt: Date.now(),
        };

        const updatedConv: AIChatConversation = {
          ...targetConv,
          messages: [...targetConv.messages, assistantMsg],
          updatedAt: Date.now(),
        };
        persistConversations([
          updatedConv,
          ...nextConvs.filter((c) => c.id !== updatedConv.id),
        ]);
      } catch (err) {
        const errorText =
          err instanceof Error
            ? err.message
            : 'خطایی در دریافت پاسخ از مربی هوشمند رخ داد.';
        const errMsg: AIChatMessage = {
          id: `msg_e_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          role: 'assistant',
          content: errorText,
          createdAt: Date.now(),
          isError: true,
        };
        const updatedConv: AIChatConversation = {
          ...targetConv,
          messages: [...targetConv.messages, errMsg],
          updatedAt: Date.now(),
        };
        persistConversations([
          updatedConv,
          ...nextConvs.filter((c) => c.id !== updatedConv.id),
        ]);
      } finally {
        abortRef.current = null;
        streamingBubbleRef.current?.reset();
        setSending(false);
      }
    },
    [
      inputText,
      sending,
      isOnline,
      config,
      activeConversation,
      conversations,
      persistConversations,
      todayKey,
      days,
      routines,
      gamification,
      settings,
    ]
  );

  const handleRetryPrompt = useCallback(
    (prompt: string) => {
      void handleSend(prompt);
    },
    [handleSend]
  );

  const updateActionStatus = useCallback(
    (
      messageId: string,
      updates: Array<{actionId: string; status: 'applied' | 'failed'; resultNote: string}>
    ) => {
      if (!activeConversation) return;
      const updateMap = new Map(updates.map((u) => [u.actionId, u]));
      const nextMessages = activeConversation.messages.map((m) => {
        if (m.id !== messageId || !m.actions) return m;
        return {
          ...m,
          actions: m.actions.map((a) => {
            const hit = updateMap.get(a.id);
            if (!hit) return a;
            return {...a, status: hit.status, resultNote: hit.resultNote};
          }),
        };
      });
      const updatedConv: AIChatConversation = {
        ...activeConversation,
        messages: nextMessages,
        updatedAt: Date.now(),
      };
      persistConversations([
        updatedConv,
        ...conversations.filter((c) => c.id !== updatedConv.id),
      ]);
    },
    [activeConversation, conversations, persistConversations]
  );

  const handleRunSingleAction = useCallback(
    (messageId: string, action: AIProposedAction) => {
      if (action.status === 'applied') return;
      const res = onExecuteAction(action);
      updateActionStatus(messageId, [
        {
          actionId: action.id,
          status: res.ok ? 'applied' : 'failed',
          resultNote: res.note,
        },
      ]);
      if (action.type === 'start_focus' || action.type === 'navigate') {
        if (res.ok) onClose();
      }
    },
    [onExecuteAction, updateActionStatus, onClose]
  );

  const handleRunAllActions = useCallback(
    (messageId: string, actions: AIProposedAction[]) => {
      const pending = actions.filter((a) => a.status !== 'applied');
      if (pending.length === 0) return;
      const results: Array<{actionId: string; status: 'applied' | 'failed'; resultNote: string}> = [];
      let shouldClose = false;
      for (const act of pending) {
        const res = onExecuteAction(act);
        results.push({
          actionId: act.id,
          status: res.ok ? 'applied' : 'failed',
          resultNote: res.note,
        });
        if (res.ok && (act.type === 'start_focus' || act.type === 'navigate')) {
          shouldClose = true;
        }
      }
      updateActionStatus(messageId, results);
      if (shouldClose) onClose();
    },
    [onExecuteAction, updateActionStatus, onClose]
  );

  if (typeof document === 'undefined') return null;

  const activePersonaLabel =
    AI_PERSONA_OPTIONS.find((p) => p.id === config.persona)?.label ?? 'دوستانه و انگیزشی';

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: settings.performanceMode ? 0 : 0.16}}
          dir="rtl"
          role="dialog"
          aria-modal="true"
          aria-label="مربی هوشمند روزدار"
          className="fixed inset-0 z-[95] w-full h-[100dvh] bg-[var(--bg-canvas)] flex flex-col overflow-hidden"
        >
          <motion.div
            initial={settings.performanceMode ? false : {y: 18, opacity: 0.94}}
            animate={{y: 0, opacity: 1}}
            exit={settings.performanceMode ? undefined : {y: 16, opacity: 0}}
            transition={{duration: 0.18, ease: [0.16, 1, 0.3, 1]}}
            className="w-full h-full bg-[var(--bg-surface)] flex flex-col overflow-hidden pt-safe-tight"
          >

            {/* Top Bar with Quick Model Switcher */}
            <header className="px-4 py-2.5 border-b border-[var(--border-subtle)] flex flex-col gap-2 shrink-0 relative z-20">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Bot className="h-5 w-5 text-[var(--accent)] shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-[15px] font-black text-[var(--text-primary)] truncate">
                      مربی هوشمند
                    </h2>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {activePersonaLabel}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={handleNewChat}
                    title="گفتگوی جدید"
                    aria-label="گفتگوی جدید"
                    className="min-h-[38px] min-w-[38px] rounded-xl glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setSubView((v) => (v === 'history' ? 'chat' : 'history'));
                    }}
                    title="تاریخچه گفتگوها"
                    aria-label="تاریخچه گفتگوها"
                    className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                      subView === 'history'
                        ? 'btn-accent-grad'
                        : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)]'
                    }`}
                  >
                    <History className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwitcherOpen(false);
                      setSubView((v) => (v === 'settings' ? 'chat' : 'settings'));
                    }}
                    title="تنظیمات API و مدل‌ها"
                    aria-label="تنظیمات API و مدل‌ها"
                    className={`min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center cursor-pointer transition-colors ${
                      subView === 'settings'
                        ? 'btn-accent-grad'
                        : 'glass-inset text-[var(--text-secondary)] hover:text-[var(--accent)]'
                    }`}
                  >
                    <Settings2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    title="بستن"
                    aria-label="بستن پنل مربی هوشمند"
                    className="min-h-[38px] min-w-[38px] rounded-xl glass-inset text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>

              {/* Quick Model Switcher Bar (Only Pinned Models + Live Benchmark) */}
              {subView === 'chat' && (
                <div ref={switcherRef} className="relative">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSwitcherOpen((o) => !o)}
                      aria-expanded={switcherOpen}
                      aria-label="انتخاب سریع مدل و پروفایل API"
                      className="flex-1 min-w-0 min-h-[36px] px-2.5 rounded-xl bg-[var(--bg-surface-muted)]/85 border border-[var(--border-subtle)] hover:border-[var(--accent)] flex items-center justify-between gap-2 text-right cursor-pointer transition-colors"
                    >
                      <div className="min-w-0 flex items-center gap-1.5">
                        {activeBenchmark ? (
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              getBenchmarkStatusStyle(activeBenchmark.status).dot
                            }`}
                            title={activeBenchmark.statusLabel}
                          />
                        ) : (
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              configReady ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                            }`}
                          />
                        )}

                        {activeConn.model ? (
                          <>
                            <span
                              dir="ltr"
                              className="font-mono text-[11.5px] font-extrabold text-[var(--text-primary)] truncate"
                              style={{unicodeBidi: 'isolate'}}
                            >
                              {activeConn.model}
                            </span>
                            {activeConn.providerName && (
                              <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[10px] font-bold text-[var(--text-secondary)] shrink-0 whitespace-nowrap">
                                {activeConn.providerName}
                              </span>
                            )}
                            {activeBenchmark && activeBenchmark.ok && activeBenchmark.ttftMs !== null && (
                              <span className="hidden sm:inline-block text-[10px] font-bold text-[var(--text-muted)] tabular-nums shrink-0">
                                {formatLatencyFa(activeBenchmark.ttftMs, num)}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[11.5px] font-bold text-[var(--text-muted)] truncate">
                            انتخاب مدل منتخب / تنظیم پروفایل API
                          </span>
                        )}
                      </div>

                      <ChevronDown
                        className={`h-4 w-4 text-[var(--text-muted)] shrink-0 transition-transform ${
                          switcherOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {pinnedEntries.length > 0 && (
                      <button
                        type="button"
                        disabled={!testingAll && !isOnline}
                        onClick={() => {
                          if (testingAll) {
                            if (!switcherOpen) setSwitcherOpen(true);
                            else void handleBenchmarkAllInSwitcher();
                          } else {
                            setSwitcherOpen(true);
                            void handleBenchmarkAllInSwitcher();
                          }
                        }}
                        title="تست سرعت زنده مدل‌های منتخب"
                        className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors ${
                          testingAll
                            ? 'bg-rose-500/15 border-rose-500/35 text-rose-600 dark:text-rose-400'
                            : 'bg-[var(--bg-surface-muted)]/85 border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--accent)]'
                        }`}
                      >
                        {testingAll ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Activity className="h-3.5 w-3.5" />
                        )}
                        <span>{testingAll ? 'در حال تست...' : 'تست سرعت'}</span>
                      </button>
                    )}
                  </div>

                  {/* Anchored Quick Switcher Popover */}
                  {switcherOpen && (
                    <div className="absolute right-0 left-0 top-[calc(100%+6px)] z-[110] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-strong)] shadow-2xl overflow-hidden">
                      <div className="px-3 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--bg-surface-muted)]/55">
                        <span className="text-[11.5px] font-extrabold text-[var(--text-primary)]">
                          مدل‌های منتخب ({formatDigits(pinnedEntries.length, num)})
                        </span>

                        {pinnedEntries.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleBenchmarkAllInSwitcher()}
                            className={`min-h-[28px] px-2.5 rounded-lg text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              testingAll
                                ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                                : 'bg-[var(--accent-soft)] text-[var(--accent)] hover:bg-[var(--accent-soft-strong)]'
                            }`}
                          >
                            {testingAll ? (
                              <>
                                <Square className="h-3 w-3 fill-current" />
                                <span>توقف</span>
                              </>
                            ) : (
                              <>
                                <Activity className="h-3 w-3" />
                                <span>تست سرعت همه</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      {pinnedEntries.length === 0 ? (
                        <div className="p-4 text-center space-y-2.5">
                          <div className="text-xs font-bold text-[var(--text-secondary)]">
                            هنوز مدل منتخبی اضافه نکرده‌ای
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                            از تنظیمات، پروفایل API بساز و مدل‌های دلخواهت را تیک بزن تا اینجا با یک لمس قابل جابه‌جایی باشند.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setSwitcherOpen(false);
                              setSubView('settings');
                            }}
                            className="min-h-[36px] px-3.5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Settings2 className="h-3.5 w-3.5" />
                            <span>تنظیم API و مدل‌های منتخب</span>
                          </button>
                        </div>
                      ) : (
                        <div className="max-h-72 overflow-y-auto p-2 space-y-1.5">
                          {pinnedEntries.map((entry) => {
                            const isSelected =
                              activeConn.providerId === entry.providerId &&
                              activeConn.model === entry.model;
                            const isTesting = Boolean(testingKeys[entry.key]);
                            const res = benchmarks[entry.key];
                            const style = res ? getBenchmarkStatusStyle(res.status) : null;
                            const isFastest =
                              fastestHealthyKey === entry.key && pinnedEntries.length > 1;
                            const canTest = Boolean(entry.baseUrl && entry.apiKey && entry.model);

                            return (
                              <div
                                key={entry.key}
                                className={`rounded-xl border transition-colors ${
                                  isSelected
                                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/35 hover:border-[var(--border-strong)]'
                                }`}
                              >
                                <div className="p-2 flex items-center justify-between gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleSwitchModel(entry)}
                                    className="flex-1 min-w-0 text-right cursor-pointer space-y-1"
                                  >
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {isSelected && (
                                        <Check className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                                      )}
                                      <span
                                        dir="ltr"
                                        className="font-mono text-[11.5px] font-extrabold text-[var(--text-primary)] truncate max-w-[190px]"
                                        style={{unicodeBidi: 'isolate'}}
                                      >
                                        {entry.model}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded-md bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[9.5px] font-bold text-[var(--text-secondary)]">
                                        {entry.providerName}
                                      </span>
                                      {isFastest && (
                                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-extrabold">
                                          سریع‌ترین
                                        </span>
                                      )}
                                    </div>

                                    {res && style && (
                                      <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                                        <span
                                          className={`px-1.5 py-0.5 rounded-md border font-extrabold ${style.badge}`}
                                        >
                                          {res.statusLabel}
                                        </span>
                                        {res.ok && (
                                          <>
                                            <span className="text-[var(--text-secondary)] font-bold tabular-nums">
                                              پینگ: {formatLatencyFa(res.ttftMs, num)}
                                            </span>
                                            <span aria-hidden="true" className="text-[var(--text-muted)]">
                                              ·
                                            </span>
                                            <span className="text-[var(--text-secondary)] font-bold tabular-nums">
                                              {formatSpeedFa(res.tokensPerSec, res.totalMs, num)}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    disabled={!canTest || isTesting || !isOnline}
                                    onClick={() => void handleBenchmarkSingleInSwitcher(entry)}
                                    title="تست سرعت این مدل"
                                    aria-label={`تست سرعت ${entry.model}`}
                                    className="h-8 w-8 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                                  >
                                    {isTesting ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                                    ) : (
                                      <Zap className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="px-3 py-2 border-t border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[var(--text-muted)]">
                          برای انتخاب مدل جدید یا افزودن API دیگر:
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            setSubView('settings');
                          }}
                          className="text-[11px] font-extrabold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          مدیریت APIها و مدل‌ها
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </header>

            {/* Body Area: Chat | Quick Settings | History */}
            {subView === 'settings' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[var(--text-primary)]">
                    تنظیمات سریع موتور API و حریم خصوصی
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSubView('chat')}
                    className="min-h-[36px] px-3 app-control glass-inset text-xs font-bold text-[var(--accent)] cursor-pointer whitespace-nowrap"
                  >
                    بازگشت به گفتگو
                  </button>
                </div>
                <AICoachSettingsCard
                  config={config}
                  numeralSystem={num}
                  onChange={onUpdateConfig}
                  compact
                />
              </div>
            ) : subView === 'history' ? (
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-black text-[var(--text-primary)]">
                    تاریخچه گفتگوها ({formatDigits(conversations.length, num)})
                  </h3>
                  <div className="flex items-center gap-2">
                    {conversations.length > 0 && (
                      <button
                        type="button"
                        onClick={handleClearAllHistory}
                        className="min-h-[36px] px-2.5 app-control text-xs font-bold text-rose-600 dark:text-rose-400 border border-rose-500/30 hover:bg-rose-500/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>پاک کردن همه</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSubView('chat')}
                      className="min-h-[36px] px-3 app-control glass-inset text-xs font-bold text-[var(--accent)] cursor-pointer whitespace-nowrap"
                    >
                      بازگشت
                    </button>
                  </div>
                </div>

                {conversations.length === 0 ? (
                  <div className="py-14 text-center space-y-2">
                    <History className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
                    <div className="text-sm font-extrabold text-[var(--text-primary)]">
                      هنوز گفتگویی ذخیره نشده
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      گفتگوهای تو به‌صورت محلی در حافظه همین دستگاه نگهداری می‌شوند.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {conversations.map((conv) => {
                      const isCurrent = conv.id === activeConvId;
                      const d = new Date(conv.updatedAt);
                      const dk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
                      return (
                        <div
                          key={conv.id}
                          className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-colors ${
                            isCurrent
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'glass-inset border-[var(--border-subtle)]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setActiveConvId(conv.id);
                              setSubView('chat');
                            }}
                            className="flex-1 min-w-0 text-right cursor-pointer"
                          >
                            <div className="text-xs sm:text-sm font-extrabold text-[var(--text-primary)] truncate">
                              {conv.title}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                              <span>{formatDigits(`${conv.messages.length} پیام`, num)}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatShortPersianDate(dk, num)}</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteConversation(conv.id)}
                            aria-label="حذف گفتگو"
                            className="min-h-[36px] min-w-[36px] rounded-xl text-[var(--text-muted)] hover:text-rose-500 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Main Chat Messages Scroll Area */}
                <div
                  ref={scrollContainerRef}
                  className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5"
                >
                  {!configReady ? (
                    <div className="py-8 px-2 text-center space-y-4 max-w-sm mx-auto">
                      <Bot className="mx-auto h-9 w-9 text-[var(--accent)]" />
                      <div className="space-y-1.5">
                        <h3 className="text-base font-black text-[var(--text-primary)]">
                          مربی هوشمند شخصی (BYOK)
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                          برای حفظ کامل حریم خصوصی و عملکرد ۱۰۰٪ آفلاین، هیچ کلید پیش‌فرضی در برنامه وجود ندارد. آدرس سرور OpenAI-Compatible، کلید API و نام مدل دلخواه خودت را وارد کن تا مربی به داده‌هایت وصل شود و مستقیماً کارها، اهداف و برنامه‌ریزی‌ات را اجرا کند.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSubView('settings')}
                        className="min-h-[44px] px-5 app-control btn-accent-grad text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Settings2 className="h-4 w-4" />
                        <span>تنظیم اتصال API</span>
                      </button>
                    </div>
                  ) : !activeConversation || activeConversation.messages.length === 0 ? (
                    <div className="py-8 px-2 text-center space-y-3 max-w-sm mx-auto">
                      <Sparkles className="mx-auto h-9 w-9 text-[var(--accent)]" />
                      <div className="space-y-1">
                        <h3 className="text-base font-black text-[var(--text-primary)]">
                          سلام! چطور کمکت کنم؟
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          می‌توانم موانع و نقاط ضعفت را تحلیل کنم، برنامه فردایت را با ساعت ۲۴ ساعته بچینم، هدفت را به کارهای روزانه بشکنم و با یک کلیک همه را مستقیم در برنامه ثبت کنم.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <ChatMessageList
                      messages={activeConversation.messages}
                      num={num}
                      sending={sending}
                      isOnline={isOnline}
                      onOpenSettings={handleOpenSettingsSubView}
                      onRetryPrompt={handleRetryPrompt}
                      onRunSingleAction={handleRunSingleAction}
                      onRunAllActions={handleRunAllActions}
                    />
                  )}

                  {/* Isolated Lightweight Live Streaming Bubble */}
                  <StreamingMessageBubble
                    ref={streamingBubbleRef}
                    active={sending}
                    num={num}
                    onContentUpdated={scrollStreamToBottomIfNear}
                  />

                  <div ref={scrollEndRef} />
                </div>

                {/* Live Offline Indicator Banner */}
                {!isOnline && (
                  <div className="mx-3 mb-1.5 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-800 dark:text-amber-200 text-[11px] font-bold flex items-center gap-2 shrink-0">
                    <WifiOff className="h-3.5 w-3.5 shrink-0" />
                    <span>اتصال اینترنت قطع است · امکانات آفلاین برنامه بدون محدودیت فعال هستند.</span>
                  </div>
                )}

                {/* Quick Prompt Action Chips */}
                <div className="px-3 pt-2 pb-1 border-t border-[var(--border-subtle)] flex items-center gap-1.5 overflow-x-auto shrink-0">
                  {AI_QUICK_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      disabled={sending || !isOnline}
                      onClick={() => void handleSend(prompt)}
                      className="min-h-[34px] px-3 rounded-xl glass-inset border border-[var(--border-subtle)] hover:border-[var(--accent)] text-[11.5px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Composer: Enter ALWAYS inserts newline; Send ONLY on clicking blue button */}
                <div className="p-3 pt-1.5 pb-safe flex items-end gap-2 shrink-0">
                  <textarea
                    ref={textareaRef}
                    dir="rtl"
                    rows={1}
                    enterKeyHint="enter"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onFocus={(e) => {
                      const el = e.currentTarget;
                      window.setTimeout(() => {
                        el.scrollIntoView({
                          behavior: settings.performanceMode ? 'auto' : 'smooth',
                          block: 'nearest',
                        });
                      }, settings.performanceMode ? 20 : 160);
                    }}
                    placeholder={
                      !isOnline
                        ? 'اتصال اینترنت قطع است — پس از اتصال پیام را ارسال کن...'
                        : configReady
                        ? 'از مربی بپرس یا بگو چه تغییری در برنامه‌ات بدهد...'
                        : 'ابتدا از آیکون تنظیمات بالا کلید API را وارد کن...'
                    }
                    className="flex-1 min-w-0 min-h-[44px] max-h-32 px-3.5 py-2.5 app-control glass-inset text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] resize-none overflow-x-hidden whitespace-pre-wrap break-words leading-relaxed transition-colors"
                  />

                  {sending ? (
                    <button
                      type="button"
                      onClick={handleStopSending}
                      aria-label="توقف درخواست"
                      className="h-11 w-11 app-control bg-rose-500/15 border border-rose-500/35 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    >
                      <Square className="h-4 w-4 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSend()}
                      disabled={!inputText.trim() || !isOnline}
                      aria-label="ارسال پیام"
                      className="h-11 w-11 app-control btn-accent-grad flex items-center justify-center shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Send className="h-4.5 w-4.5" />
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
