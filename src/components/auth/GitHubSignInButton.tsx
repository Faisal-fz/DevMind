import GitHubIcon from "@/components/shared/GitHubIcon";
import { Button } from "@/components/ui/button";
import { signInWithGitHub } from "@/actions/auth";

interface GitHubSignInButtonProps {
  callbackUrl?: string;
  label?: string;
}

export default function GitHubSignInButton({
  callbackUrl,
  label = "Sign in with GitHub",
}: GitHubSignInButtonProps) {
  return (
    <form action={signInWithGitHub}>
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
      <Button type="submit" variant="outline" size="lg" className="w-full">
        <GitHubIcon />
        {label}
      </Button>
    </form>
  );
}
