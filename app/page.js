"use client";

// The main chat screen. For now it shows the four designed states using fake data.
// Real data + AI come later (the service layer). This file is just the "rooms", not the plumbing.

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
  Button,
  Chip,
  TextField,
  IconButton,
} from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import MapIcon from "@mui/icons-material/Map";
import ExploreIcon from "@mui/icons-material/Explore";
import LinkIcon from "@mui/icons-material/Link";
import SendIcon from "@mui/icons-material/Send";

import { JOURNEYS, NURSE_ANSWER, getReply } from "./sampleData";

// One place for the app's look (colors, rounded corners).
const theme = createTheme({
  palette: { primary: { main: "#1d6e56" }, background: { default: "#faf9f5" } },
  shape: { borderRadius: 12 },
  typography: { fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif" },
});

const JOURNEY_ICON = {
  search: <SearchIcon />,
  eye: <VisibilityIcon />,
  heart: <FavoriteBorderIcon />,
  map: <MapIcon />,
};

// What each opening choice does in the demo.
function journeyReply(id) {
  if (id === "lookup" || id === "explore")
    return { user: "What does a registered nurse do?", bot: NURSE_ANSWER };
  if (id === "fit")
    return {
      user: "Find careers that fit me",
      bot: {
        kind: "answer",
        summary: "Let’s find careers that fit you.",
        detail: "First question: what kind of work do you enjoy most?",
        chips: ["Working with people", "Working with data", "Hands-on / building"],
      },
    };
  return {
    user: "Build a career plan",
    bot: {
      kind: "answer",
      summary: "Let’s build your plan.",
      detail: "Tell me a job you’re aiming for and where you are now.",
      chips: ["I have a target job", "I’m not sure yet"],
    },
  };
}

export default function Page() {
  const [messages, setMessages] = useState([]); // {role:'user'|'bot', data}
  const [input, setInput] = useState("");

  function push(role, data) {
    setMessages((m) => [...m, { role, data }]);
  }

  function ask(text) {
    if (!text.trim()) return;
    push("user", text);
    const reply = getReply(text);
    setMessages((m) => [...m, { role: "bot", data: reply }]);
  }

  function pickOption(title) {
    push("user", title);
    const bot = title.includes("Nurses") ? NURSE_ANSWER : getReply(title);
    setMessages((m) => [...m, { role: "bot", data: bot }]);
  }

  function startJourney(id) {
    const r = journeyReply(id);
    setMessages((m) => [
      ...m,
      { role: "user", data: r.user },
      { role: "bot", data: r.bot },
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
      <AppBar position="static" color="transparent" elevation={0} sx={{ borderBottom: "1px solid #eee" }}>
        <Toolbar sx={{ gap: 1 }}>
          <ExploreIcon color="primary" />
          <Typography variant="h6" sx={{ fontWeight: 500 }}>Career Coach</Typography>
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
                <Paper sx={{ px: 1.5, py: 1, bgcolor: "#efede8" }} elevation={0}>
                  <Typography variant="body2">{m.data}</Typography>
                </Paper>
              </Box>
            ) : (
              <BotBubble key={i} reply={m.data} onChip={ask} onOption={pickOption} />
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
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSend()}
            />
            <IconButton color="primary" onClick={onSend} aria-label="Send"><SendIcon /></IconButton>
          </Stack>
        </Container>
      </Box>
    </ThemeProvider>
  );
}

// One bot message. Shows the right layout for an answer, a refusal, or a clarifier.
function BotBubble({ reply, onChip, onOption }) {
  return (
    <Box sx={{ alignSelf: "flex-start", maxWidth: "95%" }}>
      <Paper variant="outlined" sx={{ p: 1.75 }}>
        <Typography variant="body1" sx={{ fontWeight: 500, mb: 1 }}>{reply.summary}</Typography>
        {reply.detail && (
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{reply.detail}</Typography>
        )}

        {reply.source && (
          <Stack direction="row" spacing={0.5}
            sx={{ alignItems: "center", color: "text.secondary", borderTop: "1px solid #eee", pt: 1, mb: 1.5 }}>
            <LinkIcon sx={{ fontSize: 16 }} />
            <Typography variant="caption">
              Source: {reply.source.title}, O*NET {reply.source.code}
            </Typography>
          </Stack>
        )}

        {reply.chips && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {reply.chips.map((c) => (
              <Chip key={c} label={c} variant="outlined" onClick={() => onChip(c)} />
            ))}
          </Stack>
        )}

        {reply.options && (
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
            {reply.options.map((o) => (
              <Chip key={o.code} label={`${o.title} · ${o.code}`} variant="outlined"
                onClick={() => onOption(o.title)} />
            ))}
          </Stack>
        )}
      </Paper>
    </Box>
  );
}
