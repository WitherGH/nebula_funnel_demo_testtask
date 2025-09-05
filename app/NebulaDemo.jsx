'use client';
import {useEffect, useMemo, useState, useRef } from "react";

//localStorage

function usePersistentState(key, initial) {
    const [state, setState] = useState(() => {
        if (typeof window === "undefined") return initial;
        try {
            const raw = window.localStorage.getItem(key);
            return raw ? JSON.parse(raw) : initial;
        } catch {
            return initial;
        }
    });
    useEffect(() => {
        if (typeof window !== "undefined") {
            window.localStorage.setItem(key, JSON.stringify(state));
        }
    },
    [key, state]);
    return [state, setState];
}

function cx(...s) {
    return s.filter(Boolean).join(" ");
}

export default function NebulaDemo() {
    const [funnel, setFunnel] = useState(null);
    const [currentId, setCurrentId] = usePersistentState("state_v1_current", "welcome");
    const [answers, setAnswers] = usePersistentState("state_v1_answers", {});
    const [history, setHistory] = usePersistentState("state_v1_history", []);
    const [errors, setErrors] = useState({});

    useEffect(() => {
        let cancelled = false;
        fetch("/funnel.json")
        .then((r) => r.json())
        .then((data) => {if(!cancelled) setFunnel(data);})
        .catch(() => {
            if (!cancelled) setFunnel({
                steps: [
                    {id: "welcome", type:"welcome", content: {title: "Nebula", subtitle: "Demo", cta: "Start" }, next: "thank_you"},
                    {id: "thank_you", type: "thank_you", content: {title: "Done", subtitle: "Fallback" }}
                ]
            });
        });
        return() => {cancelled = true;};
    }, []);

    const steps = funnel?.steps || [];
    const stepsById = useMemo(() => {
        const map = {};
        for (const s of steps) map[s.id] = s;
        return map;
    }, [steps]);

    const step = stepsById[currentId] || null;

    //progress
    const idx = useMemo(() => steps.findIndex(s => s.id === currentId), [steps, currentId]);

    const progressPct = useMemo(() => {
    if (!steps.length || idx < 0) return 0;     
    return Math.min(100, Math.max(0, Math.round(((idx + 1) / steps.length) * 100)));
    }, [steps, idx]);

    //a11y
    const headingRef = useRef(null);
    useEffect(() => {
        if (headingRef.current) headingRef.current.focus();
    }, [currentId]);

    function go(toId) {
        if (!toId || !stepsById[toId]) return;
        setErrors({});
        setHistory(h => [...h, currentId]);
        setCurrentId(toId);
    }
    function back() {
        setErrors({});
        setHistory(h => {
            if (!h.length) return h;
            const prev = h[h.length - 1];
            setCurrentId(prev);
            return h.slice(0, -1);
        });
    }
    function setAnswer(fieldId, value) {
        setAnswers(a => ({...a, [fieldId]: value}));
    }
    function isVisible(field) {
        if (!field?.visible_if) return true;
        const {field: dep, equals} = field.visible_if;
        return answers[dep] === equals;
    }

    function validateForm(fields = []) {
        const next = {};
        for (const f of fields) {
            if (!isVisible(f)) continue;
            const v = answers[f.id];

            if(f.required) {
                const empty = (typeof v === "string") ? v.trim().length === 0 : (v === undefined || v === null || v === false);
                if(empty) {
                    next[f.id] = "This field is required"; continue;
                }
            }
            if (typeof v === "string" && f.minLength && v.trim().length < f.minLength) {
                next[f.id] = `Minimum ${f.minLength} characters`; continue;
            }
            if (typeof v === "string" && f.maxLength && v.trim().length > f.maxLength) {
                next[f.id] = `Maximum ${f.maxLength} characters`; continue;
            }
            if (f.pattern) {
                try {
                    const re = new RegExp(f.pattern);
                    if (typeof v === "string" && !re.test(v.trim()))
                    {
                        next[f.id] = f.error_message || "Invalid format"; continue;
                    }
                } catch {

                }
            }
        }
        setErrors(next);
        return Object.keys(next).length === 0;
    }

    function handleWelcomeNext(step) {
        if (step?.next) go(step.next);
    } 
    function handleChoice(step, opt) {
        setAnswer(step.id, opt.id);
        go(opt.next || step.next);
    }
    function handleFormSubmit(step) {
        const ok = validateForm(step.fields || []);
        if (!ok) return;
        const nextId = step.on_valid_next || step.next;
        if (nextId) go(nextId);
    }

    //front and styles
    if (!step) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-indigo-50 to-white flex items-center justify-center">
        <div className="text-gray-700">Loading…</div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-white">
      {/*A11y*/}
      <a href="#funnel-content" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 bg-white text-black px-3 py-2 rounded">
        Skip to content
      </a>
      {/*Promo banner*/}
      <div className="w-full bg-gray-900 text-white text-md py-2 text-center">
        80% OFF for New Users
      </div>
      {/*Progress*/}
      <section className="bg-gradient-to-b from-white to-indigo-50">
        <div className="mx-auto max-w-3xl px-4 py-8" aria-label="Progress">
          <div className="h-2 w-full rounded-full bg-gray-200 overflow-hidden" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full bg-gradient-to-r from-indigo-600 to-purple-600" style={{width: `${progressPct}%`}} />
          </div>
        </div>
      </section>
      {/*Card*/}
      <section id="funnel-content" className="mx-auto max-w-3xl px-4 pb-16">
        <div className="mt-4 rounded-2xl border border-gray-200 bg-white p-6 shadow-[0_8px_40px_rgba(0,0,0,0.06)]">
          {step.type === "welcome"&& (
            <div className="space-y-4">
              <h1 ref={headingRef} tabIndex={-1} className="text-center text-3xl font-extrabold tracking-tight text-gray-900">{step.content?.title || "Welcome"}</h1>
              <p className="text-gray-800 text-center">{step.content?.subtitle || "Let’s start"}</p>
              {step.content?.body && <p className="text-gray-600">{step.content.body}</p>}
              <div className="flex justify-center">
              <button
                onClick={() => handleWelcomeNext(step)}
                className="text-xl mt inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 px-7 py-3 text-white font-semibold hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {step.content?.cta || "Start"}
              </button>
              </div>
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 text-sm text-gray-700 text-center">
                <div className="rounded-xl border border-gray-200 p-3">60M+ happy users</div>
                <div className="rounded-xl border border-gray-200 p-3">93.4% insights relevance</div>
                <div className="rounded-xl border border-gray-200 p-3">4.8/5 average rating</div>
              </div>
            </div>
          )}
          {/*questions*/}
          {step.type === "question" && step.question?.kind === "single_choice" && (
            <div className="space-y-4">
              <h2 ref={headingRef} tabIndex={-1} className="text-center text-3xl font-bold text-gray-900">{step.question?.text}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(step.question?.options || []).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => handleChoice(step, opt)}
                    className="rounded-xl border text-gray-600 border-gray-300 px-4 py-3 text-left font-semibold hover:shadow focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    {opt.label}
                  </button>
                ))}
              </div>
              {history.length > 0 && (
                <button type="button" onClick={back} className="rounded-xl border border-gray-200 px-4 py-2 font-semibold hover:shadow">
                      Back
                    </button>
              )}
            </div>
          )}
          {/*form*/}
          {step.type === "form" && (
            <div className="space-y-5">
              <h2 ref={headingRef} tabIndex={-1} className="text-3xl font-bold text-gray-900 text-center">{step.content?.title || "Form"}</h2>
              {step.content?.subtitle && <p className="-mt-3 text-center text-gray-700">{step.content.subtitle}</p>}
              <form
                onSubmit={(e) => { e.preventDefault(); handleFormSubmit(step);}}
                className="space-y-4"
                noValidate
              >
                {/*error*/}
                {Object.keys(errors).length > 0 && (
                  <div role="alert" aria-live="assertive" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    Please fix the highlighted fields below.
                  </div>
                )}
                {(step.fields || []).map((f) => {
                  if (!isVisible(f)) return null;
                  const err = errors[f.id];
                  const common = "w-full rounded-xl border px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-gray-700";
                  return (
                    <div key={f.id} className="space-y-1"> 
                      {f.type !== "checkbox" && (
                        <label htmlFor={f.id} className="block text-sm font-medium text-gray-700">{f.label}</label>
                      )}
                      {f.type === "text" && (
                        <input
                          id={f.id}
                          type="text"
                          value={answers[f.id] || ""}
                          placeholder={f.placeholder || ""}
                          onChange={(e) => setAnswer(f.id, e.target.value)}
                          className={cx(common, err ? "border-red-400" :"border-gray-200")}
                          aria-invalid={!!err}
                          aria-describedby={err ? `${f.id}-error` :undefined}
                        />
                      )}
                      {f.type === "email" && (
                        <input
                          id={f.id}
                          type="email"
                          value={answers[f.id] || ""}
                          placeholder={f.placeholder || "you@example.com"} 
                          onChange={(e) => setAnswer(f.id, e.target.value)}
                          className={cx(common, err ? "border-red-400" :"border-gray-200")}
                          aria-invalid={!!err} 
                          aria-describedby={err ? `${f.id}-error` :undefined}
                        />
                      )}
                      {f.type === "date" && (
                        <input
                          id={f.id}
                          type="date"
                          value={answers[f.id] || ""}
                          onChange={(e) => setAnswer(f.id, e.target.value)}
                          className={cx(common, err ? "border-red-400" : "border-gray-200")}
                          aria-invalid={!!err}
                          aria-describedby={err ? `${f.id}-error` :undefined}
                        />
                      )}
                      {f.type === "time" && (
                        <input
                          id={f.id}
                          type="time"
                          value={answers[f.id] || ""}
                          onChange={(e) => setAnswer(f.id, e.target.value)}
                          className={cx(common, err ? "border-red-400" : "border-gray-200")}
                          aria-invalid={!!err}
                          aria-describedby={err ? `${f.id}-error` : undefined}
                        />
                      )}
                      {f.type === "checkbox" && (
                        <label className="inline-flex items-center gap-2">
                          <input
                            id={f.id} 
                            type="checkbox"
                            checked={!!answers[f.id]}
                            onChange={(e) => setAnswer(f.id, e.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                          />
                          <span className="text-sm text-gray-800">{f.label}</span>
                        </label>
                      )}
                      {err && <p id={`${f.id}-error`} className="text-sm text-red-600">{err}</p>}
                    </div>
                  );
                })}

                <div className="flex items-center gap-3 pt-2">
                  {history.length > 0 && (
                    <button type="button" onClick={back} className="rounded-xl border border-gray-200 px-4 py-2 font-semibold hover:shadow">
                      Back
                    </button>
                  )}
                  <button type="submit" className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 font-semibold text-white hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                    Continue
                  </button>
                </div>
              </form>
            </div>
          )}

          {/*end*/}
          {step.type === "thank_you" && (
            <div className="space-y-4 text-gray-900 text-center">
              <h2 ref={headingRef} tabIndex={-1} className="text-3xl font-bold mt-2">{step.content?.title || "Thank you"}</h2>
              <p className="text-gray-600 -mt-1">{step.content?.subtitle || "You can proceed"}</p>
              {/*store badges*/}
              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <a
                  href="https://apps.apple.com/app/id1459969523"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Download on the App Store"
                  className="focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-xl -mt-6"
                >
                  <img src="/badges/app-store.svg" alt="Download on the App Store" width="180" height="20" />
                </a>
                <a
                  href="https://play.google.com/store/apps/details?id=genesis.nebula"
                  target="_blank"
                  rel="noreferrer"
                  aria-label="Get it on Google Play"
                  className="focus:outline-none focus:ring-2 focus:ring-indigo-500 rounded-xl -mt-6"
                >
                  <img src="/badges/google-play.svg" alt="Get it on Google Play" width="180" height="20" />
                </a>
              </div>
              <div className="-mt-2">
                <button
                  onClick={() => { setHistory([]); setAnswers({}); setErrors({}); setCurrentId("welcome"); }}
                  className="text-gray-600 underline underline-offset-4"
                >
                  Restart
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}