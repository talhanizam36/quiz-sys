export interface AiGradeResult {
  marks: number;
  feedback: string;
  provider: 'gemini' | 'groq' | 'grok';
}

export async function gradePracticalWithAi(params: {
  title: string;
  description: string;
  explanation: string;
  maxMarks: number;
  studentCode: string;
}): Promise<{ result?: AiGradeResult; error?: string }> {
  const { title, description, explanation, maxMarks, studentCode } = params;

  // Compact prompt + 1500-char code cap to minimize token usage
  const prompt = `Grade student web dev code (0-${maxMarks} marks). Award partial credit proportionally if partially correct (not all-or-nothing).
Q: ${title}
Req: ${description.slice(0, 300)}
Rubric: ${explanation.slice(0, 200)}
Code:
${studentCode.slice(0, 1500)}
Return JSON only: {"marks":<number>,"feedback":"<1 short sentence>"}`;

  const errors: string[] = [];

  // 1. Try Gemini first
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    for (const model of ['gemini-3-flash-preview', 'gemini-2.5-flash']) {
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                responseMimeType: 'application/json',
                maxOutputTokens: 120,
              },
            }),
          }
        );
        if (resp.ok) {
          const data = await resp.json();
          const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
          const parsed = JSON.parse(raw);
          return {
            result: {
              marks: Math.min(maxMarks, Math.max(0, Number(parsed.marks) || 0)),
              feedback: String(parsed.feedback || ''),
              provider: 'gemini',
            },
          };
        }
        const txt = await resp.text().catch(() => '');
        errors.push(`Gemini(${model}) ${resp.status}: ${txt.slice(0, 80)}`);
      } catch (e: any) {
        errors.push(`Gemini(${model}): ${e?.message || 'failed'}`);
      }
    }
  }

  // 2. Automatic Fallback to Groq (console.groq.com - fast & free tier)
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    for (const model of [
      'llama-3.3-70b-versatile',
      'openai/gpt-oss-20b',
      'meta-llama/llama-4-scout-17b-16e-instruct',
    ]) {
      try {
        const resp = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 350,
            temperature: 0,
          }),
        });
        if (resp.ok) {
          const data = await resp.json();
          const raw = data?.choices?.[0]?.message?.content || '{}';
          const match = raw.match(/\{[\s\S]*\}/);
          const parsed = JSON.parse(match ? match[0] : raw);
          return {
            result: {
              marks: Math.min(maxMarks, Math.max(0, Number(parsed.marks) || 0)),
              feedback: String(parsed.feedback || ''),
              provider: 'groq',
            },
          };
        }
        const txt = await resp.text().catch(() => '');
        errors.push(`Groq(${model}) ${resp.status}: ${txt.slice(0, 80)}`);
      } catch (e: any) {
        errors.push(`Groq(${model}): ${e?.message || 'failed'}`);
      }
    }
  }

  // 3. Automatic Fallback to Grok (xAI)
  const grokKey = process.env.GROK_API_KEY;
  if (grokKey) {
    try {
      const resp = await fetch('https://api.x.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${grokKey}`,
        },
        body: JSON.stringify({
          model: 'grok-3-mini-fast',
          messages: [{ role: 'user', content: prompt }],
          max_tokens: 120,
          temperature: 0,
        }),
      });
      if (resp.ok) {
        const data = await resp.json();
        const raw = data?.choices?.[0]?.message?.content || '{}';
        const match = raw.match(/\{[\s\S]*\}/);
        const parsed = JSON.parse(match ? match[0] : raw);
        return {
          result: {
            marks: Math.min(maxMarks, Math.max(0, Number(parsed.marks) || 0)),
            feedback: String(parsed.feedback || ''),
            provider: 'grok',
          },
        };
      }
      const txt = await resp.text().catch(() => '');
      errors.push(`Grok ${resp.status}: ${txt.slice(0, 80)}`);
    } catch (e: any) {
      errors.push(`Grok: ${e?.message || 'failed'}`);
    }
  }

  return { error: errors.join(' | ') || 'No AI API key configured' };
}
