"use client";

// The main chat screen. It now talks to the REAL service layer at /api/ask:
// the server looks up facts in your knowledge graph and a grounded AI words the answer.
// This file is the "rooms"; the plumbing runs on the server so your key stays hidden.

import { useState } from "react";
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
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import MapIcon from "@mui/icons-material/Map";
import ExploreIcon from "@mui/icons-material/Explore";
import LinkIcon from "@mui/icons-material/Link";
import SendIcon from "@mui/icons-material/Send";
import SchoolIcon from "@mui/icons-material/School";

import { JOURNEYS } from "./sampleData";

// One place for the app's look (colors, rounded corners).
const theme = createTheme({
  palette: {
    primary: { main: "#1e293b" },   // slate (header, buttons)
    secondary: { main: "#0891b2" },  // cyan (accents, source link)
    background: { default: "#eef3f8" }, // cool page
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
      source: d.source,
    };
  }
  // refusal and clarifier already have summary + options
  return d;
}

export default function Page() {
  const [messages, setMessages] = useState([]); // {role:'user'|'bot', data}
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  // Ask the real server route, showing a "thinking" bubble while we wait.
  async function ask(text) {
    const q = (text || "").trim();
    if (!q || busy) return;
    setBusy(true);
    setMessages((m) => [...m, { role: "user", data: q }, { role: "bot", data: { kind: "loading" } }]);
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
    // replace the last "loading" bot bubble with the real reply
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

  // Clicking a suggested job looks it up by its exact O*NET code (one precise match).
  function pickOption(option) {
    ask(option.code || option.title);
  }

  // The four opening cards.
  function startJourney(id) {
    if (id === "lookup") return ask("What does a registered nurse do?");
    if (id === "explore") return ask("What does a software developer do?");
    // "fit me" and "build a plan" are a separate guided feature, not built yet: stay honest.
    setMessages((m) => [
      ...m,
      { role: "user", data: JOURNEYS.find((j) => j.id === id)?.label || "Guided help" },
      {
        role: "bot",
        data: {
          kind: "note",
          summary: "That guided flow is coming later.",
          detail: "For now, type any job title or question (like \"what does an electrician earn?\") and I'll answer from the Department of Labor data.",
        },
      },
    ]);
  }

  function onSend() {
    ask(input);
    setInput("");
  }

  const started = messages.length > 0;

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <AppBar position="static" elevation={0} sx={{ bgcolor: "primary.main" }}>
        <Toolbar sx={{ gap: 1 }}>
          <ExploreIcon sx={{ color: "#fff" }} />
          <Typography variant="h6" sx={{ fontWeight: 500, color: "#fff" }}>Prospect</Typography>
        </Toolbar>
      </AppBar>

      <Container maxWidth="sm" sx={{ py: 3, pb: 12 }}>
        {!started && (
          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>What would you like to do?</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Pick one to get started.
            </Typography>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5 }}>
              {JOURNEYS.map((j) => (
                <Paper
                  key={j.id}
                  variant="outlined"
                  onClick={() => startJourney(j.id)}
                  sx={{ p: 2, cursor: "pointer", "&:hover": { borderColor: "primary.main" } }}
                >
                  <Box sx={{ color: "primary.main", mb: 1 }}>{JOURNEY_ICON[j.icon]}</Box>
                  <Typography variant="body2">{j.label}</Typography>
                </Paper>
              ))}
            </Box>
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

      <Box sx={{ position: "fixed", bottom: 0, left: 0, right: 0, bgcolor: "background.default", borderTop: "1px solid #eee" }}>
        <Container maxWidth="sm" sx={{ py: 1.5 }}>
          <Stack direction="row" spacing={1}>
            <TextField
              fullWidth size="small" placeholder="Or type a question…"
              value={input}
              disabled={busy}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSend()}
            />
            <IconButton color="primary" onClick={onSend} aria-label="Send" disabled={busy}><SendIcon /></IconButton>
          </Stack>
        </Container>
      </Box>
    </ThemeProvider>
  );
}

// One bot message. Shows the right layout for an answer, a refusal, a clarifier, or a note.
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
          <Stack direction="row" spacing={0.5}
            sx={{ alignItems: "flex-start", color: "text.secondary", mb: 1.5 }}>
            <SchoolIcon sx={{ fontSize: 16, mt: "2px" }} />
            <Typography variant="caption">Typical education: {reply.education}</Typography>
          </Stack>
        )}

        {reply.source && (
          <Stack direction="row" spacing={0.5}
            sx={{ alignItems: "center", color: "secondary.main", borderTop: "1px solid #eee", pt: 1, mb: reply.options ? 1.5 : 0 }}>
            <LinkIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption">
              Source: {reply.source.title}, O*NET {reply.source.code}
            </Typography>
          </Stack>
        )}

        {reply.options && reply.options.length > 0 && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {reply.options.map((o) => (
              <Chip key={o.code} label={`${o.title} · ${o.code}`} variant="outlined"
                onClick={() => onOption(o)} />
            ))}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
