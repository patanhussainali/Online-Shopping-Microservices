// A newly created account must not inherit orders if a database ID was reused.
export function customerOrders(user, orders) {
  if (!user || user.id == null || !Array.isArray(orders)) return [];
  const created = Date.parse(user.createdAt);
  return orders.filter(order => {
    if (String(order.userId) !== String(user.id)) return false;
    const placed = Date.parse(order.createdAt);
    return !Number.isFinite(created) || !Number.isFinite(placed) || placed >= created;
  });
}
