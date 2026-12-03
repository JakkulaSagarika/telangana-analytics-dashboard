"""Shared disclosure controls for public aggregate responses."""

MIN_PUBLIC_GROUP_SIZE = 20


def public_count(value):
    """Return an exact count only when the cohort reaches the public minimum."""
    return value if value is not None and value >= MIN_PUBLIC_GROUP_SIZE else None


def public_partition_count(total, value):
    """Hide a partition count when it or its complementary group is too small."""
    if total is None or value is None:
        return None
    complement = total - value
    if min(total, value, complement) < MIN_PUBLIC_GROUP_SIZE:
        return None
    return value


def public_groups(queryset, total_count, count_field="total_applications"):
    """Apply primary and complementary suppression to a grouped aggregate.

    The complement is the population count not represented in released groups.
    If it would be smaller than the minimum, withhold one more released group
    so a suppressed small group cannot be recovered by subtraction.
    """
    rows = list(queryset)
    released = [row for row in rows if row[count_field] >= MIN_PUBLIC_GROUP_SIZE]
    if total_count is None:
        return released

    withheld_total = total_count - sum(row[count_field] for row in released)
    if 0 < withheld_total < MIN_PUBLIC_GROUP_SIZE and released:
        secondary = min(released, key=lambda row: row[count_field])
        released.remove(secondary)
    return released
