import Link from "next/link";
import { notFound } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getVerifiedUser } from "@/lib/auth/session";
import { Share } from "@/features/market/social";
import { readBoard } from "@/features/market/actions";
import { Thread } from "@/features/market/feedback";
import { z } from "zod";
export default async function Post({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const db = await createSupabaseServerClient();
  const result = await db
    ?.from("recruitment_posts")
    .select("title,content,project_group_id")
    .eq("id", id)
    .eq("moderation_status", "approved")
    .maybeSingle();
  const post = result?.data;
  if (!post) notFound();
  const user = await getVerifiedUser();
  return (
    <article className="mx-auto max-w-2xl space-y-5 wrap-anywhere">
      <Link className="text-primary" href="/recruitment">
        ← Bảng tin
      </Link>
      <h1 className="text-2xl font-bold">{post.title}</h1>
      <p className="whitespace-pre-wrap">{post.content}</p>
      {post.project_group_id && (
        <Link className="text-primary" href={"/projects/" + post.project_group_id}>
          Xem nhóm đồ án
        </Link>
      )}
      <Share id={id} title={post.title} />
      {user ? (
        <Thread post={id} me={user.userId} initial={(await readBoard("thread", id))?.feedback ?? []} />
      ) : (
        <Link className="text-primary" href={"/login?next=/recruitment/" + id}>
          Đăng nhập để bình luận
        </Link>
      )}
    </article>
  );
}
