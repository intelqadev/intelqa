import { ApplicationEntry } from "@/components/application-entry";

/** Existing application entry point, retained at "/" for app hosts and legacy links. */
export default function Index() {
  return <ApplicationEntry />;
}
