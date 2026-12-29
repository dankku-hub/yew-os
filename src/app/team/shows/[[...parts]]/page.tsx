import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminFrame } from "@/components/admin-frame";
import { requireWorkspace } from "@/features/workspace/access";
import { loadTeamShows } from "@/features/workspace/shows";
import { TeamShowDetail, TeamShowsList } from "@/features/workspace/team-shows-view";

type Props = { params: Promise<{ parts?: string[] }> };

async function TeamShows({ params }: Props) {
  await requireWorkspace();
  const { parts } = await params;
  if (parts && parts.length > 1) notFound();
  const id = parts?.[0];
  const shows = await loadTeamShows(id, undefined, { includeRosterPhones: Boolean(id) });
  if (id && !shows.length) notFound();

  return <AdminFrame connected team>
    {id ? <TeamShowDetail show={shows[0]} /> : <TeamShowsList shows={shows} />}
  </AdminFrame>;
}

export default function Page(props: Props) {
  return <Suspense fallback={<main className="content">Loading shows…</main>}><TeamShows {...props} /></Suspense>;
}
