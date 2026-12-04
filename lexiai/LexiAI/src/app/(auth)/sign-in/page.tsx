import AuthContainer from "@/components/auth/auth-container";

export const metadata = {
  title: "Sign In | LexiAI",
  description: "Access your LexiAI account",
};

export default function SignInPage() {
  return <AuthContainer whichForm="signin" />;
}
