"use client";

// The main chat screen for Prospect. Talks to the real service layer:
//  - /api/jobs  : live "search as you type" job suggestions
//  - /api/ask   : grounded answer / clarifier / refusal (AI key stays server-side)

import { useState, useRef } from "react";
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
import SchoolIcon from "@mui/icons-material/School";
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

// Turn the server's reply into the shape this screen draws.
function normalize(d) {
  if (!d) return { kind: "error", summary: "No answer came back." };
  if (d.error) return { kind: "error", summary: "Something went wrong.", detail: d.error };
  if (d.kind === "answer") {
    return {
      kind: "answer",
      summary: d.title,
      detail: d.text,
      education: d.education,
      related: d.related || [],
      source: d.source,
    };
  }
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

  const started = messages.length > 0;

  function goHome() {
    setMessages([]);
    setInput("");
    setSuggestions([]);
    setMode("home");
  }

  function focusInput() {
    setTimeout(() => inputRef.current?.focus(), 50);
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

  // Ask the real server route, showing a "thinking" bubble while we wait.
  async function ask(text, label) {
    const q = (text || "").trim();
    if (!q || busy) return;
    const shown = ((label ?? text) || "").trim(); // what the user sees (a job name, not its code)
    setBusy(true);
    setInput("");
    setSuggestions([]);
    setMode("home");
    setMessages((m) => [...m, { role: "user", data: shown }, { role: "bot", data: { kind: "loading" } }]);
    let reply;
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      reply = normalize(await res.json());
    } catch (e) {
      reply = { kind: "error", summary: "Couldn't reach the server.", detail: String(e) };
    }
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

  function pickOption(option) {
    ask(option.code || option.title, option.title);
  }

  function startJourney(id) {
    if (id === "lookup" || id === "explore") {
      setMode("lookup");
      focusInput();
      return;
    }
    setMode("soon"); // fit / plan: not built yet
  }

  function onSend() {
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
                const soon = j.id === "fit" || j.id === "plan";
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
              <BotBubble key={i} reply={m.data} onOption={pickOption} />
            )
          )}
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

// One bot message. Shows the right layout for an answer, refusal, clarifier, note, or loading.
function BotBubble({ reply, onOption }) {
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

  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>{reply.summary}</Typography>
        {reply.detail && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{reply.detail}</Typography>
        )}

        {reply.education && (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: "flex-start", color: "text.secondary", mb: 1.5 }}>
            <SchoolIcon sx={{ fontSize: 16, mt: "2px" }} />
            <Typography variant="caption">Typical education: {reply.education}</Typography>
          </Stack>
        )}

        {reply.source && (
          <Stack direction="row" spacing={0.5}
            sx={{ alignItems: "center", color: "secondary.main", borderTop: "1px solid #eee", pt: 1, mb: (reply.options?.length || reply.related?.length) ? 1.5 : 0 }}>
            <LinkIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption">Source: {reply.source.title}, O*NET {reply.source.code}</Typography>
          </Stack>
        )}

        {reply.options && reply.options.length > 0 && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {reply.options.map((o) => (
              <Chip key={o.code} label={`${o.title} · ${o.code}`} variant="outlined" onClick={() => onOption(o)} />
            ))}
          </Stack>
        )}

        {reply.related && reply.related.length > 0 && (
          <Box>
            <Typography variant="caption" color="text.secondary">Related careers</Typography>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", mt: 0.5 }}>
              {reply.related.map((o) => (
                <Chip key={o.code} label={o.title} variant="outlined" size="small" onClick={() => onOption(o)} />
              ))}
            </Stack>
          </Box>
        )}
      </Paper>
    </Box>
  );
}
