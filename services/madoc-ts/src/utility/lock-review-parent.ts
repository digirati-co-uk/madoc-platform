import { DatabaseTransactionConnectionType, sql } from 'slonik';

export async function lockReviewParent(connection: DatabaseTransactionConnectionType, parentId: string) {
  const key = `madoc:review-parent:${parentId}`;
  await connection.query(sql`select pg_advisory_xact_lock(hashtext(${key})::bigint)`);
}
