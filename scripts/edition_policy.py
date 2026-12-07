"""Shared editorial edition quotas and compatibility with early RSS editions."""
from collections import Counter

CATEGORIES = ("国内新闻", "国际政治", "娱乐文化", "消费科技", "Apple")
STORIES_PER_CATEGORY = 5


def minimum_stories(category):
    return 3 if category == "Apple" else STORIES_PER_CATEGORY


def validate_categories(categories):
    counts = Counter(categories)
    if set(counts) != set(CATEGORIES) or any(
        not minimum_stories(category) <= counts[category] <= STORIES_PER_CATEGORY
        for category in CATEGORIES
    ):
        raise ValueError(f"Incomplete or invalid edition: {dict(counts)}")


def rss_categories(items):
    categories = [item.findtext("category") for item in items]
    if len(items) == len(CATEGORIES) * STORIES_PER_CATEGORY and not any(categories):
        categories = [category for category in CATEGORIES for _ in range(STORIES_PER_CATEGORY)]
    validate_categories(categories)
    return categories
