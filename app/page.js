"use client";

// The main chat screen for Prospect. Talks to the real service layer:
//  - /api/jobs  : live "search as you type" job suggestions
//  - /api/ask   : grounded answer / detail / clarifier / refusal (AI key stays server-side)
//
// It's a real conversation: the app remembers the job you're on, answers short first,
// and lets you dig into tasks, skills, knowledge, education, pay, or related careers.

import { useState, useRef, useEffect } from "react";
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  AppBar,
  Toolbar,
  Container,
  Box,
  Stack,
  Paper,
  Typography,
  Chip,
  TextField,
  IconButton,
  CircularProgress,
  Button,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import MapIcon from "@mui/icons-material/Map";
import ExploreIcon from "@mui/icons-material/Explore";
import LinkIcon from "@mui/icons-material/Link";
import SendIcon from "@mui/icons-material/Send";
import RestartAltIcon from "@mui/icons-material/RestartAlt";

import { JOURNEYS } from "./sampleData";

const theme = createTheme({
  palette: {
    primary: { main: "#1e293b" },
    secondary: { main: "#0891b2" },
    background: { default: "#eef3f8" },
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    h6: { fontFamily: "'Space Grotesk', system-ui, sans-serif", fontWeight: 500 },
  },
});

const JOURNEY_ICON = {
  search: <SearchIcon />,
  eye: <VisibilityIcon />,
  heart: <FavoriteBorderIcon />,
  map: <MapIcon />,
};

// The follow-up buttons, in order, with the words the person sees.
const ASPECT_ORDER = ["tasks", "skills", "knowledge", "education", "pay", "related"];
const ASPECT_LABEL = {
  tasks: "Day-to-day tasks",
  skills: "Skills",
  knowledge: "Knowledge",
  education: "Education",
  pay: "Pay",
  related: "Related careers",
};

// The guided "find careers that fit me" questions. Keys are O*NET's RIASEC interest types;
// the labels are the plain words the person sees.
const INTEREST_OPTIONS = [
  { key: "Social", label: "Helping and teaching people" },
  { key: "Realistic", label: "Building and fixing things" },
  { key: "Investigative", label: "Analyzing and researching" },
  { key: "Conventional", label: "Organizing and working with data" },
  { key: "Artistic", label: "Creating and designing" },
  { key: "Enterprising", label: "Leading and persuading" },
];
const TRAINING_OPTIONS = [
  { key: "little", label: "A little" },
  { key: "some", label: "Some" },
  { key: "lot", label: "A lot" },
];
// The "build a career plan" background question (schooling finished so far).
const SCHOOLING_OPTIONS = [
  { key: "hs", label: "High school" },
  { key: "some", label: "Some college" },
  { key: "bachelors", label: "Bachelor's" },
  { key: "grad", label: "Graduate degree" },
];

// Turn the server's reply into the shape this screen draws.
function normalize(d) {
  if (!d) return { kind: "error", summary: "No answer came back." };
  if (d.error) return { kind: "error", summary: "Something went wrong.", detail: d.error };
  if (d.kind === "answer") {
    return { kind: "answer", summary: d.title, detail: d.text, code: d.code, source: d.source, available: d.available || [] };
  }
  if (d.kind === "detail") {
    return {
      kind: "detail",
      summary: d.heading,
      items: d.items || null,
      options: d.options || null,
      detail: d.text || null,
      code: d.code,
      source: d.source,
      available: d.available || [],
    };
  }
  if (d.kind === "shortlist") {
    return { kind: "shortlist", summary: d.heading, detail: d.intro, options: d.options || [], note: d.note || null };
  }
  if (d.kind === "plan-schooling") {
    return { kind: "pick-schooling", code: d.code, title: d.title };
  }
  if (d.kind === "plan") {
    return { kind: "plan", bottomLine: d.bottomLine, steps: d.steps || [], title: d.title, code: d.code, source: d.source };
  }
  // plan-clarify and plan-nomatch already carry summary + options
  return d; // refusal and clarifier already have summary + options
}

export default function Page() {
  const [messages, setMessages] = useState([]); // {role:'user'|'bot', data}
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [mode, setMode] = useState("home"); // home | lookup | soon
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const currentCode = useRef(""); // the job the conversation is currently about
  const pendingGoal = useRef(false); // waiting for the person to name their goal job (plan flow)
  const endRef = useRef(null);

  const started = messages.length > 0;

  // Keep the newest message in view, so tapping a follow-up visibly does something.
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  // Stop any pending "search as you type" lookup (so suggestions don't pop back after sending).
  function clearSuggest() {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSuggestions([]);
  }

  function goHome() {
    setMessages([]);
    setInput("");
    setSuggestions([]);
    setMode("home");
    currentCode.current = "";
  }

  function focusInput() {
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  // Replace the latest "thinking" bubble with the real reply.
  function settle(reply) {
    if (reply.code) currentCode.current = reply.code;
    setMessages((m) => {
      const copy = [...m];
      for (let i = copy.length - 1; i >= 0; i--) {
        if (copy[i].role === "bot") {
          copy[i] = { role: "bot", data: reply };
          break;
        }
      }
      return copy;
    });
    setBusy(false);
  }

  // Live job suggestions as the person types.
  function onInputChange(v) {
    setInput(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const query = v.trim();
    if (query.length < 2) {
      setSuggestions([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/jobs?q=${encodeURIComponent(query)}`);
        const d = await res.json();
        setSuggestions(d.jobs || []);
      } catch {
        setSuggestions([]);
      }
    }, 200);
  }

  // Ask a question. Sends the remembered job so follow-ups like "how much do they earn?" work.
  async function ask(text, label) {
    const q = (text || "").trim();
    if (!q || busy) return;
    const shown = ((label ?? text) || "").trim();
    setBusy(true);
    setInput("");
    clearSuggest();
    setMode("home");
    setMessages((m) => [...m, { role: "user", data: shown }, { role: "bot", data: { kind: "loading" } }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, code: currentCode.current || "" }),
      });
      settle(normalize(await res.json()));
    } catch (e) {
      settle({ kind: "error", summary: "Couldn't reach the server.", detail: String(e) });
    }
  }

  // Tap a follow-up button: fetch just that detail for the job in view.
  async function askAspect(code, aspect) {
    if (busy) return;
    setBusy(true);
    setInput("");
    clearSuggest();
    setMessages((m) => [...m, { role: "user", data: ASPECT_LABEL[aspect] }, { role: "bot", data: { kind: "loading" } }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, aspect }),
      });
      settle(normalize(await res.json()));
    } catch (e) {
      settle({ kind: "error", summary: "Couldn't reach the server.", detail: String(e) });
    }
  }

  // "Build a plan" isn't built yet; say so honestly instead of faking it.
  function comingSoon() {
    setMessages((m) => [
      ...m,
      { role: "user", data: "Build a plan" },
      {
        role: "bot",
        data: {
          kind: "note",
          summary: "Building a career plan is coming soon",
          detail: "That guided, step-by-step plan isn't built yet. For now you can explore any job, its tasks, skills, knowledge, education, pay, and related careers.",
        },
      },
    ]);
  }

  function pickOption(option) {
    if (pendingGoal.current) {
      pendingGoal.current = false;
      pickGoal(option);
      return;
    }
    ask(option.code || option.title, option.title);
  }

  // "Find careers that fit me": a short guided conversation, one question per bubble.
  function startDiscover() {
    setMode("home");
    currentCode.current = "";
    clearSuggest();
    setMessages((m) => [
      ...m,
      { role: "user", data: "Help me find a career that fits me" },
      { role: "bot", data: { kind: "pick-interests" } },
    ]);
  }

  // After the person picks interests, echo their choice and ask the training question.
  function submitInterests(selected) {
    setMessages((m) => [
      ...m,
      { role: "user", data: selected.map((s) => s.label).join(", ") },
      { role: "bot", data: { kind: "pick-training", interests: selected } },
    ]);
  }

  // After the training choice, fetch the matching shortlist from the server.
  async function submitTraining(interests, training) {
    if (busy) return;
    setBusy(true);
    clearSuggest();
    setMessages((m) => [
      ...m,
      { role: "user", data: training.label },
      { role: "bot", data: { kind: "loading" } },
    ]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interests: interests.map((i) => i.key), training: training.key }),
      });
      settle(normalize(await res.json()));
    } catch (e) {
      settle({ kind: "error", summary: "Couldn't reach the server.", detail: String(e) });
    }
  }

  // "Build a career plan" from the home card: ask for the goal job first (free text).
  function startPlanGoal() {
    setMode("home");
    currentCode.current = "";
    clearSuggest();
    pendingGoal.current = true;
    setMessages((m) => [
      ...m,
      { role: "user", data: "Build a career plan" },
      { role: "bot", data: { kind: "note", summary: "What career do you want to aim for?", detail: "Type a job title, like registered nurse or electrician." } },
    ]);
    focusInput();
  }

  // The person typed their goal job: resolve it (match / clarify / no match), then ask schooling.
  async function resolvePlanGoal(text) {
    const q = (text || "").trim();
    if (!q || busy) return;
    pendingGoal.current = false;
    setBusy(true);
    setInput("");
    clearSuggest();
    setMessages((m) => [...m, { role: "user", data: q }, { role: "bot", data: { kind: "loading" } }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planGoal: q }),
      });
      const data = normalize(await res.json());
      // If the goal was unclear or not found, let the next typed line be another goal attempt.
      if (data.kind === "plan-nomatch" || data.kind === "plan-clarify") pendingGoal.current = true;
      settle(data);
    } catch (e) {
      settle({ kind: "error", summary: "Couldn't reach the server.", detail: String(e) });
    }
  }

  // A specific goal was picked (from a clarify / no-match list): go straight to the schooling question.
  function pickGoal(option) {
    pendingGoal.current = false;
    setMessages((m) => [
      ...m,
      { role: "user", data: option.title },
      { role: "bot", data: { kind: "pick-schooling", code: option.code, title: option.title } },
    ]);
  }

  // "Build a plan" from a job already in view: skip the goal question, ask schooling.
  function startPlanFor(code) {
    setMessages((m) => [
      ...m,
      { role: "user", data: "Build a plan" },
      { role: "bot", data: { kind: "pick-schooling", code } },
    ]);
  }

  // Schooling chosen: fetch the step-by-step plan for the target job.
  async function submitSchooling(code, schooling) {
    if (busy) return;
    setBusy(true);
    clearSuggest();
    setMessages((m) => [...m, { role: "user", data: schooling.label }, { role: "bot", data: { kind: "loading" } }]);
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: code, schooling: schooling.key }),
      });
      settle(normalize(await res.json()));
    } catch (e) {
      settle({ kind: "error", summary: "Couldn't reach the server.", detail: String(e) });
    }
  }

  // Reveal the next plan step as its own bubble (one step at a time).
  function nextPlanStep(steps, index, source) {
    setMessages((m) => [
      ...m,
      { role: "bot", data: { kind: "plan-step", step: steps[index], steps, index, total: steps.length, source } },
    ]);
  }

  function startJourney(id) {
    if (id === "lookup" || id === "explore") {
      setMode("lookup");
      focusInput();
      return;
    }
    if (id === "fit") {
      startDiscover();
      return;
    }
    if (id === "plan") {
      startPlanGoal();
      return;
    }
    setMode("lookup");
    focusInput();
  }

  function onSend() {
    if (pendingGoal.current) {
      resolvePlanGoal(input);
      return;
    }
    ask(input);
  }

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppBar position="static" elevation={0} sx={{ bgcolor: "primary.main" }}>
        <Toolbar sx={{ gap: 1 }}>
          <Box onClick={goHome} sx={{ display: "flex", alignItems: "center", gap: 1, cursor: "pointer" }}>
            <ExploreIcon sx={{ color: "#fff" }} />
            <Typography variant="h6" sx={{ fontWeight: 500, color: "#fff" }}>Prospect</Typography>
          </Box>
          <Box sx={{ flexGrow: 1 }} />
          {started && (
            <Button onClick={goHome} startIcon={<RestartAltIcon />} sx={{ color: "#fff" }}>
              Start over
            </Button>
          )}
        </Toolbar>
      </AppBar>

      <Container maxWidth="sm" sx={{ py: 3, pb: 14 }}>
        {!started && mode === "home" && (
          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>What would you like to do?</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Pick one to get started.</Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
              {JOURNEYS.map((j) => {
                const soon = false; // all four journeys are built now
                return (
                  <Paper
                    key={j.id}
                    variant="outlined"
                    onClick={() => startJourney(j.id)}
                    sx={{ p: 2, cursor: "pointer", position: "relative", "&:hover": { borderColor: "primary.main" } }}
                  >
                    {soon && (
                      <Chip label="Soon" size="small"
                        sx={{ position: "absolute", top: 8, right: 8, height: 20, fontSize: 11, bgcolor: "#e2e8f0" }} />
                    )}
                    <Box sx={{ color: soon ? "text.disabled" : "primary.main", mb: 1 }}>{JOURNEY_ICON[j.icon]}</Box>
                    <Typography variant="body2" color={soon ? "text.secondary" : "text.primary"}>{j.label}</Typography>
                  </Paper>
                );
              })}
            </Box>
          </Box>
        )}

        {!started && mode === "lookup" && (
          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>Search for a job</Typography>
            <Typography variant="body2" color="text.secondary">
              Start typing a job title below (like nurse or electrician), and pick from the matches.
            </Typography>
          </Box>
        )}

        {!started && mode === "soon" && (
          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>Coming later</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              This guided flow isn't built yet. For now, look up a specific job and I'll answer from the Department of Labor data.
            </Typography>
            <Button variant="outlined" onClick={() => { setMode("lookup"); focusInput(); }}>
              Look up a job instead
            </Button>
          </Box>
        )}

        <Stack spacing={2} sx={{ mt: started ? 0 : 3 }}>
          {messages.map((m, i) =>
            m.role === "user" ? (
              <Box key={i} sx={{ alignSelf: "flex-end", maxWidth: "85%" }}>
                <Paper sx={{ px: 1.5, py: 1, bgcolor: "#e2e8f0" }} elevation={0}>
                  <Typography variant="body2">{m.data}</Typography>
                </Paper>
              </Box>
            ) : (
              <BotBubble key={i} reply={m.data} onOption={pickOption} onAspect={askAspect} onComingSoon={comingSoon} onInterests={submitInterests} onTraining={submitTraining} onBuildPlan={startPlanFor} onGoal={pickGoal} onSchooling={submitSchooling} onNextStep={nextPlanStep} />
            )
          )}
          <Box ref={endRef} />
        </Stack>
      </Container>

      <Box sx={{ position: "fixed", bottom: 0, left: 0, right: 0, bgcolor: "background.default", borderTop: "1px solid #dce4ee" }}>
        <Container maxWidth="sm" sx={{ py: 1.5 }}>
          {suggestions.length > 0 && (
            <Paper variant="outlined" sx={{ mb: 1, maxHeight: 220, overflowY: "auto" }}>
              {suggestions.map((j) => (
                <Box
                  key={j.code}
                  onClick={() => pickOption(j)}
                  sx={{ px: 1.5, py: 1, cursor: "pointer", borderBottom: "1px solid #eef3f8", "&:hover": { bgcolor: "#f1f5f9" } }}
                >
                  <Typography variant="body2">{j.title}</Typography>
                  <Typography variant="caption" color="text.secondary">O*NET {j.code}</Typography>
                </Box>
              ))}
            </Paper>
          )}
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth size="small" placeholder="Search a job, or type a question…"
              inputRef={inputRef}
              value={input}
              disabled={busy}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSend()}
            />
            <IconButton color="primary" onClick={onSend} aria-label="Send" disabled={busy}><SendIcon /></IconButton>
          </Stack>
        </Container>
      </Box>
    </ThemeProvider>
  );
}

// The row of follow-up buttons under an answer, so the conversation never dead-ends.
function FollowUps({ available, code, onAspect, onBuildPlan }) {
  const items = ASPECT_ORDER.filter((a) => available?.includes(a));
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography variant="caption" color="text.secondary">More about this job</Typography>
      <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 0.5 }}>
        {items.map((a) => (
          <Chip key={a} label={ASPECT_LABEL[a]} size="small" variant="outlined" onClick={() => onAspect(code, a)} />
        ))}
        <Chip label="Build a plan" size="small" variant="outlined" color="secondary" onClick={() => onBuildPlan(code)} />
      </Stack>
    </Box>
  );
}

// One bot message. Shows the right layout for answer / detail / clarifier / refusal / note / loading,
// plus the guided "find careers" steps (pick-interests, pick-training) and its shortlist.
function BotBubble({ reply, onOption, onAspect, onComingSoon, onInterests, onTraining, onBuildPlan, onGoal, onSchooling, onNextStep }) {
  if (reply.kind === "loading") {
    return (
      <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
        <Paper variant="outlined" sx={{ p: 1.75 }}>
          <Stack direction="row" spacing={1} sx={{ alignItems: "center", color: "text.secondary" }}>
            <CircularProgress size={16} />
            <Typography variant="body2">Thinking…</Typography>
          </Stack>
        </Paper>
      </Box>
    );
  }

  if (reply.kind === "pick-interests") {
    return <PickInterests onSubmit={onInterests} />;
  }
  if (reply.kind === "pick-training") {
    return <PickTraining interests={reply.interests} onSubmit={onTraining} />;
  }
  if (reply.kind === "pick-schooling") {
    return <PickSchooling code={reply.code} onSubmit={onSchooling} />;
  }

  // The goal job was ambiguous or not found: offer choices that lead into the schooling step.
  if (reply.kind === "plan-clarify" || reply.kind === "plan-nomatch") {
    return (
      <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
        <Paper variant="outlined" sx={{ p: 1.75 }}>
          <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>{reply.summary}</Typography>
          {reply.options && reply.options.length > 0 && (
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
              {reply.options.map((o) => (
                <Chip key={o.code} label={`${o.title} · ${o.code}`} variant="outlined" onClick={() => onGoal(o)} />
              ))}
            </Stack>
          )}
        </Paper>
      </Box>
    );
  }

  // The career plan: a bottom line + the first step, or one later step, each revealed on tap.
  if (reply.kind === "plan" || reply.kind === "plan-step") {
    const isStart = reply.kind === "plan";
    const steps = reply.steps || [];
    const index = isStart ? 0 : reply.index;
    const step = isStart ? steps[0] : reply.step;
    const total = isStart ? steps.length : reply.total;
    const source = reply.source;
    const hasNext = index + 1 < total;
    return (
      <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
        <Paper variant="outlined" sx={{ p: 1.75 }}>
          {isStart && reply.bottomLine && (
            <Typography variant="body1" sx={{ fontWeight: 500, mb: 1.5 }}>{reply.bottomLine}</Typography>
          )}
          <PlanStepContent step={step} onOption={onOption} />
          {source && (
            <Stack direction="row" spacing={0.5}
              sx={{ alignItems: "center", color: "secondary.main", borderTop: "1px solid #eee", pt: 1, mt: 1.5 }}>
              <LinkIcon sx={{ fontSize: 16 }} />
              <Typography variant="caption">Source: {source.title}, O*NET {source.code}</Typography>
            </Stack>
          )}
          {hasNext ? (
            <Chip label="Next step" size="small" variant="outlined" color="secondary"
              onClick={() => onNextStep(steps, index + 1, source)} sx={{ mt: 1.5 }} />
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
              That's the plan. Tap any related role above to explore it.
            </Typography>
          )}
        </Paper>
      </Box>
    );
  }
  if (reply.kind === "shortlist") {
    return (
      <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
        <Paper variant="outlined" sx={{ p: 1.75 }}>
          <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>{reply.summary}</Typography>
          {reply.detail && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{reply.detail}</Typography>
          )}
          {reply.options && reply.options.length > 0 && (
            <Stack spacing={1}>
              {reply.options.map((o) => (
                <Paper key={o.code} variant="outlined" onClick={() => onOption(o)}
                  sx={{ p: 1, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>{o.title}</Typography>
                  {o.note && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{o.note}</Typography>}
                  <Typography variant="caption" color="secondary.main">O*NET {o.code}</Typography>
                </Paper>
              ))}
            </Stack>
          )}
          {reply.note && (
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1 }}>{reply.note}</Typography>
          )}
        </Paper>
      </Box>
    );
  }

  const isDetail = reply.kind === "detail";

  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant={isDetail ? "subtitle2" : "body1"} sx={{ fontWeight: 500, mb: 1 }}>
          {reply.summary}
        </Typography>

        {reply.detail && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{reply.detail}</Typography>
        )}

        {reply.items && reply.items.length > 0 && (
          <Box component="ul" sx={{ m: 0, mb: 1.5, pl: 2.5 }}>
            {reply.items.map((it, i) => (
              <Typography key={i} component="li" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{it}</Typography>
            ))}
          </Box>
        )}

        {reply.source && (
          <Stack direction="row" spacing={0.5}
            sx={{ alignItems: "center", color: "secondary.main", borderTop: "1px solid #eee", pt: 1 }}>
            <LinkIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption">Source: {reply.source.title}, O*NET {reply.source.code}</Typography>
          </Stack>
        )}

        {/* Related careers (from a detail): rows with a one-line relation note + the O*NET code. */}
        {reply.options && reply.options.length > 0 && isDetail && (
          <Stack spacing={1} sx={{ mt: 1.5 }}>
            {reply.options.map((o) => (
              <Paper
                key={o.code}
                variant="outlined"
                onClick={() => onOption(o)}
                sx={{ p: 1, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}
              >
                <Typography variant="body2" sx={{ fontWeight: 500 }}>{o.title}</Typography>
                {o.note && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{o.note}</Typography>}
                <Typography variant="caption" color="secondary.main">O*NET {o.code}</Typography>
              </Paper>
            ))}
          </Stack>
        )}

        {/* Clarifier / refusal options: pick-one chips. */}
        {reply.options && reply.options.length > 0 && !isDetail && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 1.5 }}>
            {reply.options.map((o) => (
              <Chip key={o.code} label={`${o.title} · ${o.code}`} variant="outlined" onClick={() => onOption(o)} />
            ))}
          </Stack>
        )}

        {/* follow-up buttons for an answer or a detail about a job */}
        {(reply.kind === "answer" || reply.kind === "detail") && reply.code && (
          <FollowUps available={reply.available} code={reply.code} onAspect={onAspect} onBuildPlan={onBuildPlan} />
        )}
      </Paper>
    </Box>
  );
}

// Step 1 of "find careers that fit me": pick up to 2 interests, then Next. Locks once answered.
function PickInterests({ onSubmit }) {
  const [sel, setSel] = useState([]);
  const [done, setDone] = useState(false);
  const chosen = (key) => sel.some((s) => s.key === key);
  const toggle = (opt) => {
    if (done) return;
    setSel((cur) =>
      cur.some((s) => s.key === opt.key)
        ? cur.filter((s) => s.key !== opt.key)
        : cur.length >= 2
          ? cur
          : [...cur, opt]
    );
  };
  const submit = () => {
    if (done || !sel.length) return;
    setDone(true);
    onSubmit(sel);
  };
  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>
          First, what kind of work pulls you in? Pick up to 2.
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {INTEREST_OPTIONS.map((o) => (
            <Chip
              key={o.key}
              label={o.label}
              variant={chosen(o.key) ? "filled" : "outlined"}
              color={chosen(o.key) ? "secondary" : "default"}
              onClick={() => toggle(o)}
              disabled={done && !chosen(o.key)}
            />
          ))}
        </Stack>
        {!done && (
          <Button variant="contained" size="small" onClick={submit} disabled={!sel.length} sx={{ mt: 1.5 }}>
            Next
          </Button>
        )}
      </Paper>
    </Box>
  );
}

// Step 2 of "find careers that fit me": pick a training level. One tap advances; locks after.
function PickTraining({ interests, onSubmit }) {
  const [done, setDone] = useState(false);
  const pick = (opt) => {
    if (done) return;
    setDone(true);
    onSubmit(interests, opt);
  };
  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>
          Got it. How much training are you up for?
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {TRAINING_OPTIONS.map((o) => (
            <Chip key={o.key} label={o.label} variant="outlined" onClick={() => pick(o)} disabled={done} />
          ))}
        </Stack>
      </Paper>
    </Box>
  );
}

// "Build a career plan" background question: how much schooling finished. One tap advances; locks.
function PickSchooling({ code, onSubmit }) {
  const [done, setDone] = useState(false);
  const pick = (opt) => {
    if (done) return;
    setDone(true);
    onSubmit(code, opt);
  };
  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>
          How much schooling have you finished?
        </Typography>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {SCHOOLING_OPTIONS.map((o) => (
            <Chip key={o.key} label={o.label} variant="outlined" onClick={() => pick(o)} disabled={done} />
          ))}
        </Stack>
      </Paper>
    </Box>
  );
}

// One step of a career plan: a heading, optional text, a bulleted list, or tappable related roles.
function PlanStepContent({ step, onOption }) {
  if (!step) return null;
  return (
    <Box>
      <Typography variant="subtitle2" sx={{ fontWeight: 500, mb: 0.5 }}>{step.heading}</Typography>
      {step.text && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: step.items || step.options ? 1 : 0 }}>{step.text}</Typography>
      )}
      {step.items && step.items.length > 0 && (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {step.items.map((it, i) => (
            <Typography key={i} component="li" variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>{it}</Typography>
          ))}
        </Box>
      )}
      {step.options && step.options.length > 0 && (
        <Stack spacing={1} sx={{ mt: 1 }}>
          {step.options.map((o) => (
            <Paper key={o.code} variant="outlined" onClick={() => onOption(o)}
              sx={{ p: 1, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{o.title}</Typography>
              {o.note && <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>{o.note}</Typography>}
              <Typography variant="caption" color="secondary.main">O*NET {o.code}</Typography>
            </Paper>
          ))}
        </Stack>
      )}
    </Box>
  );
}
