import AlertSignup from "@/components/ui/AlertSignup";
import FollowFeedLink from "@/components/ui/FollowFeedLink";
import { alertsEnabled } from "@/lib/alerts/config";

/** Email alerts when they are configured; otherwise the page's RSS feed. */
export default function FollowButton(props: { kind: "empresa" | "organisme"; id: string; name: string; feedHref: string }) {
  return alertsEnabled() ? <AlertSignup {...props} /> : <FollowFeedLink href={props.feedHref} page={props.kind} />;
}
