export const metadata = {
  title: "Career Coach",
  description:
    "A career-coaching chatbot grounded in U.S. O*NET and BLS data.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
