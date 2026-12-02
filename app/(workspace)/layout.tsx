import WorkspaceEntry from "@/components/studio/workspace-entry";

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {children}
      <WorkspaceEntry />
    </>
  );
}
