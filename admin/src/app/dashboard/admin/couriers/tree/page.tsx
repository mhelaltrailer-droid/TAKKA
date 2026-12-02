import Link from "next/link";

import { requireRole } from "@/lib/auth";
import { COURIER_STATUS_LABELS } from "@/lib/courier-review";
import { db } from "@/lib/db";

import { CouriersShell } from "../ui";

type Node = {
  id: string;
  fullName: string;
  status: keyof typeof COURIER_STATUS_LABELS;
  depth: number;
  referrerCourierId: string | null;
  seedLabel: string | null;
};

function countDescendants(
  id: string,
  children: Map<string | null, Node[]>,
): number {
  const direct = children.get(id) ?? [];
  return direct.reduce((n, c) => n + 1 + countDescendants(c.id, children), 0);
}

function TreeNode({
  node,
  tree,
}: {
  node: Node;
  tree: Map<string | null, Node[]>;
}) {
  const kids = tree.get(node.id) ?? [];
  const total = countDescendants(node.id, tree);
  const label = (
    <span className="text-sm">
      <Link
        href={`/dashboard/admin/couriers/${node.id}`}
        className="font-medium underline"
      >
        {node.fullName}
      </Link>{" "}
      <span className="text-zinc-500">
        · {COURIER_STATUS_LABELS[node.status]} · مباشر {kids.length} · إجمالي{" "}
        {total}
      </span>
    </span>
  );
  if (kids.length === 0) {
    return <li className="py-1">{label}</li>;
  }
  return (
    <li className="py-1">
      <details open={node.depth < 2}>
        <summary className="cursor-pointer">{label}</summary>
        <ul className="mr-5 border-r border-zinc-200 pr-3">
          {kids.map((kid) => (
            <TreeNode key={kid.id} node={kid} tree={tree} />
          ))}
        </ul>
      </details>
    </li>
  );
}

export default async function AdminCourierTreePage() {
  await requireRole(["admin"]);
  const rows = (await db.courierProfile.findMany({
    orderBy: { createdAt: "asc" },
    take: 3000,
    select: {
      id: true,
      fullName: true,
      status: true,
      depth: true,
      referrerCourierId: true,
      seedLabel: true,
    },
  })) as Node[];

  const children = new Map<string | null, Node[]>();
  for (const row of rows) {
    const list = children.get(row.referrerCourierId) ?? [];
    list.push(row);
    children.set(row.referrerCourierId, list);
  }
  const roots = children.get(null) ?? [];
  const bySeed = new Map<string, Node[]>();
  for (const root of roots) {
    const key = root.seedLabel ?? "بدون بذرة";
    bySeed.set(key, [...(bySeed.get(key) ?? []), root]);
  }

  return (
    <CouriersShell
      title="شجرة الشبكة"
      subtitle={`إجمالي المناديب: ${rows.length}. الشجرة بتبدأ من كود البذرة، وكل مندوب تحته اللي جابهم. دوس على اسم المندوب تشوف الـ upline بتاعه وتجمّد فرعه.`}
    >
      {bySeed.size === 0 ? (
        <p className="rounded-3xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500">
          لسه مفيش شبكة.
        </p>
      ) : null}
      {[...bySeed.entries()].map(([seed, seedRoots]) => (
        <section
          key={seed}
          className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
        >
          <h2 className="mb-2 text-lg font-bold">بذرة: {seed}</h2>
          <ul>
            {seedRoots.map((root) => (
              <TreeNode key={root.id} node={root} tree={children} />
            ))}
          </ul>
        </section>
      ))}
    </CouriersShell>
  );
}
