<template>
  <span class="rating-stars" :title="count > 0 ? `${value} / 5` : ''">
    <template v-if="count > 0">
      <i v-for="n in 5" :key="n" :class="starClass(n)" class="text-warning"></i>
      <span v-if="showValue" class="ms-1 me-1 fw-semibold">{{ value }}</span>
      <span v-if="showCount" class="text-muted small">({{ count }})</span>
    </template>
    <span v-else class="text-muted small">{{ $t('rating.none') }}</span>
  </span>
</template>

<script>
// Stars for a rating that is computed from real patient ratings. With no ratings yet it says so instead of "0 / 5".
export default {
  name: 'RatingStars',
  props: {
    rating: { type: Number, default: 0 },
    count: { type: Number, default: 0 },
    showValue: { type: Boolean, default: true },
    showCount: { type: Boolean, default: true }
  },
  computed: {
    value() {
      return Number(this.rating || 0).toFixed(1)
    }
  },
  methods: {
    starClass(n) {
      const r = Number(this.rating || 0)
      if (r >= n - 0.25) return 'fas fa-star' // full
      if (r >= n - 0.75) return 'fas fa-star-half-alt' // half
      return 'far fa-star' // empty
    }
  }
}
</script>