import { PRIVACY_POLICY, USER_AGREEMENT } from "@/lib/terms";

const link = "font-bold underline underline-offset-4";

/** "Sign-Speak's user agreement and privacy policy", linked. */
export function TermsLinks() {
  return (
    <>
      Sign-Speak&apos;s{" "}
      <a href={USER_AGREEMENT} target="_blank" rel="noopener" className={link}>user agreement</a> and{" "}
      <a href={PRIVACY_POLICY} target="_blank" rel="noopener" className={link}>privacy policy</a>
    </>
  );
}
