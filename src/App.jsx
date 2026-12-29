import { useEffect, useState } from 'react';
import Editor from '@monaco-editor/react';
import {
  Activity, ArrowDownToLine, ArrowRight, Bot, Check, ChevronDown, ChevronRight,
  CircleAlert, CircleCheck, Clock3, Code2, Command, FileCode2, GitBranch,
  Lightbulb, ListFilter, Menu, Play, Plus, Search, Settings2, ShieldAlert,
  Sparkles, Terminal, WandSparkles, X,
} from 'lucide-react';

const starterCodeByLanguage = {
  javascript: `function findDuplicates(numbers) {
  // Write your code here
  return [];
}

console.log(findDuplicates([4, 2, 7, 2, 9, 4]));`,
  python: `def find_duplicates(numbers):
    # Write your code here
    return []

print(find_duplicates([4, 2, 7, 2, 9, 4]))`,
  cpp: `#include <iostream>
#include <vector>

std::vector<int> findDuplicates(const std::vector<int>& numbers) {
  // Write your code here
  return {};
}

int main() {
  std::vector<int> values;
  const auto result = findDuplicates(values);
  std::cout << result.size();
  return 0;
}`,
};

const sampleFiles = [
  { name: 'duplicateFinder.js', type: 'javascript' },
  { name: 'mergeSort.js', type: 'javascript' },
  { name: 'apiRoutes.js', type: 'javascript' },
];

const countLoops = (code, language) => {
  if (language === 'python') {
    return (code.match(/^\s*(?:for\b.*\bin\b|while\b.*:)/gm) || []).length;
  }
  return (code.match(/\b(for|while)\s*\(/g) || []).length;
};

const hasNestedLoops = (code, language) => {
  if (language === 'python') {
    const loopLines = [...code.matchAll(/^(\s*)(?:for\b.*\bin\b|while\b.*:)/gm)];
    return loopLines.some((match, index) =>
      loopLines.slice(index + 1).some((nextMatch) =>
        nextMatch[1].length > match[1].length,
      ),
    );
  }
  return /for\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\b(for|while)\s*\(/.test(code)
    || /while\s*\([^)]*\)[^{]*\{[\s\S]{0,600}?\b(for|while)\s*\(/.test(code);
};

const localAnalysis = (code, language = 'javascript') => {
  const nestedLoops = hasNestedLoops(code, language) ? 1 : 0;
  const loops = countLoops(code, language);
  const issues = [];
  if (nestedLoops) issues.push({ severity: 'high', title: 'Nested iteration detected', detail: 'This loop runs once for every item in the outer loop. Runtime can grow quadratically as the input expands.', line: Math.max(1, code.slice(0, code.search(/for\s*\(/)).split('\n').length) });
  if (/console\.log\s*\(/.test(code)) issues.push({ severity: 'low', title: 'Console output in source', detail: 'Remove or replace this output before shipping production code.', line: code.slice(0, code.search(/console\.log\s*\(/)).split('\n').length + 1 });
  if (/\.push\s*\(/.test(code) && nestedLoops) issues.push({ severity: 'medium', title: 'Repeated values may be collected', detail: 'The same matching pair can be found in both directions. Consider a Set to keep results unique.', line: Math.max(1, code.slice(0, code.search(/\.push\s*\(/)).split('\n').length) });
  if (!issues.length) issues.push({ severity: 'good', title: 'No obvious issues found', detail: 'The quick static checks did not flag anything in this snippet.', line: 1 });
  return {
    complexity: { time: nestedLoops ? 'O(n²)' : loops ? 'O(n)' : 'O(1)', space: /\[\]|new Set|new Map/.test(code) ? 'O(n)' : 'O(1)', score: nestedLoops ? 72 : loops ? 38 : 16 },
    issues,
    suggestions: nestedLoops ? [
      { title: 'Track seen values', body: 'Use a Set while scanning once. That changes the main pass from quadratic to linear time.', code: 'const seen = new Set();\nconst duplicates = new Set();\nfor (const value of numbers) {\n  if (seen.has(value)) duplicates.add(value);\n  seen.add(value);\n}' },
      { title: 'Avoid duplicate pairs', body: 'If pair comparisons are required, start the inner loop at i + 1 to avoid checking the same pair twice.', code: 'for (let j = i + 1; j < numbers.length; j++) {' },
    ] : [
      { title: 'Add a boundary test', body: 'Check empty input and a single-item input to confirm the edge cases are handled.', code: 'if (numbers.length < 2) return [];'},
      { title: 'Make intent explicit', body: 'A short function comment can clarify the expected output and whether duplicate values are unique.', code: '/** Returns each repeated value once. */' },
    ],
  };
};

function App() {
  const [code, setCode] = useState(starterCodeByLanguage.javascript);
  const [language, setLanguage] = useState('javascript');
  const [analysis, setAnalysis] = useState(() => localAnalysis(starterCodeByLanguage.javascript));
  const [activeTab, setActiveTab] = useState('Issues');
  const [activeSuggestion, setActiveSuggestion] = useState(0);
  const [running, setRunning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [output, setOutput] = useState('');
  const [outputOpen, setOutputOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [mobilePanel, setMobilePanel] = useState(false);
  const [activeFile, setActiveFile] = useState(sampleFiles[0].name);

  useEffect(() => {
    if (!notice) return undefined;
    const timeout = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const analyze = async () => {
    setRunning(true);
    try {
      const response = await fetch('https://code-editor-backend-black.vercel.app/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language }),
      });
      if (!response.ok) throw new Error('API unavailable');
      setAnalysis(await response.json());
      setNotice('Analysis complete');
    } catch {
      setAnalysis(localAnalysis(code, language));
      setNotice('Local analysis complete');
    } finally {
      setRunning(false);
    }
  };

  const applySuggestion = () => {
    const suggestion = analysis.suggestions[activeSuggestion];
    if (!suggestion?.code) return;
    setCode(suggestion.code);
    setNotice('Suggestion added to editor');
  };

  const exportCode = () => {
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = activeFile;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const changeLanguage = (newLanguage) => {
    setLanguage(newLanguage);
    setCode(starterCodeByLanguage[newLanguage]);
  };

  const runCode = async () => {
    setExecuting(true);
    setOutputOpen(true);
    setOutput('Running...'); 
    try {
      const response = await fetch('https://code-editor-backend-black.vercel.app/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, language }),
      });
      const responseText = await response.text();
      let result;
      try {
        result = JSON.parse(responseText);
      } catch {
        throw new Error(`Run API returned a non-JSON response (HTTP ${response.status}). Check that the backend is running on port 5000.`);
      }
      if (!response.ok) throw new Error(result.error || 'Run failed');
      const text = `${result.stdout || ''}${result.stderr || ''}`.trim();
      setOutput(text || `Process exited with code ${result.exitCode}. No output.`);
    } catch (error) {
      setOutput(`Error: ${error.message}`);
    } finally {
      setExecuting(false);
    }
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Ravi's Code Editor home">
          <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="1" y="1" width="30" height="30" rx="8" />
            <path d="M10.5 11.5 6.8 16l3.7 4.5M21.5 11.5 25.2 16l-3.7 4.5" />
            <path d="M18.2 9.8 13.8 22" />
          </svg>
          <span className="brand-wordmark"><strong>Ravi's</strong><small>Code Editor</small></span>
        </a>
        <div className="topbar-project"><span className="crumb-muted">workspace</span><ChevronRight size={14} /><strong>untitled-project</strong><span className="saved-indicator"><span /> Saved</span></div>
        <div className="topbar-actions">
          <button className="icon-button mobile-menu" aria-label="Toggle analysis panel" onClick={() => setMobilePanel(!mobilePanel)}><Menu size={17} /></button>
          <button className="icon-button" aria-label="Search files" title="Search files"><Search size={16} /></button>
          <span className="top-divider" />
          <button className="share-button" onClick={exportCode}><ArrowDownToLine size={15} /> Export</button>
          <button className="avatar" aria-label="Account menu">R</button>
        </div>
      </header>

      <div className="workspace">
        <aside className="activity-rail">
          <button className="rail-icon selected" title="Explorer" aria-label="Explorer"><FileCode2 size={18} /></button>
          <button className="rail-icon" title="Search" aria-label="Search"><Search size={18} /></button>
          <button className="rail-icon" title="Source control" aria-label="Source control"><GitBranch size={18} /></button>
          <div className="rail-spacer" />
          <button className="rail-icon" title="Settings" aria-label="Settings"><Settings2 size={18} /></button>
        </aside>

        <aside className="file-sidebar">
          <div className="sidebar-heading"><span>EXPLORER</span><button className="icon-quiet" title="More actions" aria-label="More actions"><span>···</span></button></div>
          <button className="project-toggle"><ChevronDown size={14} /><span>UNTITLED-PROJECT</span></button>
          <div className="file-list">
            {sampleFiles.map((file, index) => (
              <button key={file.name} className={`file-row ${activeFile === file.name ? 'active' : ''}`} onClick={() => { setActiveFile(file.name); setLanguage('javascript'); if (index === 0) setCode(starterCodeByLanguage.javascript); else setCode(`// ${file.name}\n\nfunction ${index === 1 ? 'mergeSort' : 'createRoutes'}() {\n  // Start building here\n}\n`); }}>
                <span className={`file-type type-${index}`}>{index === 2 ? '◇' : 'JS'}</span>{file.name}
              </button>
            ))}
            <button className="new-file" onClick={() => setNotice('New file creation is coming soon')}><Plus size={13} /> New file</button>
          </div>
          <div className="sidebar-bottom"><div className="sidebar-branch"><GitBranch size={13} /> main <ChevronDown size={12} /></div><span className="connection-status"><span /> Local workspace</span></div>
        </aside>

        <section className="editor-column">
          <div className="editor-tabs"><div className="file-tab"><span className="file-type">JS</span>{activeFile}</div><div className="editor-language-control"><label htmlFor="editor-language">Language</label><select id="editor-language" value={language} onChange={(event) => changeLanguage(event.target.value)} aria-label="Editor language"><option value="javascript">JavaScript</option><option value="python">Python</option><option value="cpp">C++</option></select></div><button className="run-button" onClick={runCode} disabled={executing}><Play size={13} />{executing ? 'Running...' : 'Run'}</button><button className="icon-quiet tab-more" aria-label="More editor actions"><span>···</span></button></div>
          <div className="breadcrumb"><span>src</span><ChevronRight size={12} /><span>{activeFile}</span><ChevronRight size={12} /><span className="breadcrumb-symbol">findDuplicates</span></div>
          <div className="editor-wrap">
            <Editor
              height="100%"
              language={language}
              theme="vs-dark"
              value={code}
              onChange={(value) => setCode(value ?? '')}
              options={{
                automaticLayout: true,
                minimap: { enabled: true, scale: 0.8, showSlider: 'mouseover' },
                fontFamily: "'Cascadia Code', 'SFMono-Regular', Consolas, monospace",
                fontSize: 13,
                lineHeight: 23,
                fontLigatures: true,
                padding: { top: 18 },
                scrollBeyondLastLine: false,
                roundedSelection: false,
                renderLineHighlight: 'line',
                cursorBlinking: 'smooth',
                smoothScrolling: true,
                wordWrap: 'off',
                scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
              }}
            />
          </div>
          <div className="editor-status"><span><GitBranch size={12} /> main*</span><span><CircleCheck size={12} /> {analysis.issues.filter((issue) => issue.severity === 'high').length ? '1 problem' : 'Ready'}</span><span className="status-spacer" /><span>UTF-8</span><span>LF</span><span>Ln {code.split('\n').length}, Col 1</span></div>
        </section>

        <aside className={`insight-panel ${mobilePanel ? 'mobile-open' : ''}`}>
          <div className="panel-header"><div><span className="panel-kicker">CODE INSIGHT</span><h1>Make it better<span>.</span></h1></div><button className="icon-quiet close-mobile" onClick={() => setMobilePanel(false)} aria-label="Close panel"><X size={16} /></button></div>
          <button className={`analyze-button ${running ? 'is-running' : ''}`} onClick={analyze} disabled={running}><Sparkles size={16} />{running ? 'Analyzing...' : 'Analyze code'}<span className="shortcut"><Command size={11} /> ↵</span></button>
          <div className="analysis-meta"><span><Activity size={13} /> Static analysis</span><span className="meta-dot" /><span>Just now</span></div>

          <div className="complexity-block">
            <div className="section-title"><span>COMPLEXITY</span><button className="help-dot" title="Estimated from code structure">i</button></div>
            <div className="complexity-grid">
              <div className="complexity-cell"><span className="complexity-label">TIME</span><strong className={analysis.complexity.time.includes('²') ? 'warn-text' : ''}>{analysis.complexity.time}</strong><span className="complexity-caption">runtime</span></div>
              <div className="complexity-cell"><span className="complexity-label">SPACE</span><strong>{analysis.complexity.space}</strong><span className="complexity-caption">memory</span></div>
            </div>
            <div className="score-row"><span>Complexity score</span><strong>{analysis.complexity.score}<small> / 100</small></strong></div>
            <div className="score-track"><span style={{ width: `${analysis.complexity.score}%` }} /></div>
            <div className="score-legend"><span>Light</span><span>Heavy</span></div>
          </div>

          <div className="insight-tabs"><button className={activeTab === 'Issues' ? 'active' : ''} onClick={() => setActiveTab('Issues')}>Issues <span>{analysis.issues.filter((item) => item.severity !== 'good').length}</span></button><button className={activeTab === 'Suggestions' ? 'active' : ''} onClick={() => setActiveTab('Suggestions')}>Suggestions <span>{analysis.suggestions.length}</span></button></div>
          {activeTab === 'Issues' ? (
            <div className="issue-list">
              {analysis.issues.map((issue, index) => (
                <button key={`${issue.title}-${index}`} className="issue-item" onClick={() => setNotice(`Line ${issue.line}: ${issue.title}`)}>
                  <span className={`issue-icon ${issue.severity}`}>{issue.severity === 'good' ? <CircleCheck size={15} /> : issue.severity === 'high' ? <ShieldAlert size={15} /> : <CircleAlert size={15} />}</span>
                  <span className="issue-copy"><strong>{issue.title}</strong><span>{issue.detail}</span><small>Line {issue.line} <span className={`severity ${issue.severity}`}>{issue.severity === 'good' ? 'CLEAR' : issue.severity.toUpperCase()}</span></small></span>
                  <ChevronRight size={14} className="issue-chevron" />
                </button>
              ))}
              <button className="view-all" onClick={() => setNotice('Showing all detected issues')}>View all findings <ArrowRight size={13} /></button>
            </div>
          ) : (
            <div className="suggestion-list">
              {analysis.suggestions.map((suggestion, index) => (
                <button key={suggestion.title} className={`suggestion-card ${activeSuggestion === index ? 'selected' : ''}`} onClick={() => setActiveSuggestion(index)}>
                  <span className="suggestion-icon"><Lightbulb size={15} /></span><span><strong>{suggestion.title}</strong><small>{suggestion.body}</small></span>
                </button>
              ))}
              <button className="apply-suggestion" onClick={applySuggestion}><WandSparkles size={14} /> Insert suggestion</button>
            </div>
          )}

          <div className="ai-note"><span className="ai-note-icon"><Bot size={16} /></span><span><strong>AI pair programmer</strong><small>Suggestions are local examples. Connect an AI provider to enable generated advice.</small></span><ChevronDown size={14} /></div>
        </aside>
      </div>
      {outputOpen && <section className="output-panel"><div className="output-heading"><strong>Output</strong><button onClick={() => setOutputOpen(false)} aria-label="Close output"><X size={14} /></button></div><pre>{output || 'Run code to see output.'}</pre></section>}
      <footer className="bottom-bar"><span><Terminal size={13} /> Problems <b>{analysis.issues.filter((item) => item.severity !== 'good').length}</b></span><span><Clock3 size={13} /> Last analysis 12s ago</span><button onClick={() => setOutputOpen(!outputOpen)}><ChevronUpIcon /> Output</button><span className="bottom-spacer" /><span className="powered-label"><span /> All systems operational</span></footer>
      {notice && <div className="toast"><Check size={14} />{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={13} /></button></div>}
    </main>
  );
}

function ChevronUpIcon() {
  return <ChevronDown size={13} className="rotate-up" />;
}

export default App;
