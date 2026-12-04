import AuthContainer from "@/components/auth/auth-container";

export const metadata = {
  title: "Sign Up | LexiAI",
  description: "Join LexiAI and start your journey",
};

export default function SignUpPage() {
  return <AuthContainer whichForm="signup" />;
}
