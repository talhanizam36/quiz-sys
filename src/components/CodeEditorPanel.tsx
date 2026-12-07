import { useMemo } from 'react';
import CodeMirror from '@uiw/react-codemirror';
import { html } from '@codemirror/lang-html';
import { css } from '@codemirror/lang-css';
import { javascript } from '@codemirror/lang-javascript';
import { oneDark } from '@codemirror/theme-one-dark';
import { RotateCcw, Terminal } from 'lucide-react';
import { SandboxedPreview } from './SandboxedPreview';

interface CodeEditorPanelProps {
  code: string;
  starterCode: string;
  language: string;
  onChange: (value: string) => void;
  readOnly?: boolean;
}

export function CodeEditorPanel({
  code,
  starterCode,
  language,
  onChange,
  readOnly = false,
}: CodeEditorPanelProps) {
  const extensions = useMemo(() => {
    if (language === 'css') return [css()];
    if (language === 'javascript' || language === 'jsx' || language === 'react') {
      return [javascript({ jsx: true })];
    }
    return [html()];
  }, [language]);

  const formattedCode = useMemo(() => {
    if (!code) return '';
    // Prettify single-line HTML starter code if needed
    if (language === 'html' && !code.includes('\n') && code.includes('><')) {
      return code.replace(/></g, '>\n<');
    }
    return code;
  }, [code, language]);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161c2a]">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              {language} Editor
            </span>
          </div>
          {!readOnly && (
            <button
              type="button"
              onClick={() => onChange(starterCode)}
              className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
        <CodeMirror
          value={formattedCode}
          height="360px"
          theme={oneDark}
          extensions={extensions}
          onChange={(val) => onChange(val)}
          editable={!readOnly}
          className="text-sm"
        />
      </div>

      <SandboxedPreview code={code} language={language} />
    </div>
  );
}
