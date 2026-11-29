/** Each page in the app settles in when you navigate to it (see .page-enter). */
export default function AppTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
