<template>
  <div class="tag-input form-control d-flex flex-wrap align-items-center gap-1" @click="$refs.field.focus()">
    <span v-for="(tag, i) in modelValue" :key="tag" class="badge bg-primary d-inline-flex align-items-center">
      {{ tag }}
      <button type="button" class="btn-close btn-close-white ms-2" style="font-size: 0.6rem;" :aria-label="$t('common.delete')" @click.stop="remove(i)"></button>
    </span>
    <input
      ref="field"
      v-model="text"
      class="tag-field flex-grow-1"
      :placeholder="modelValue.length ? '' : placeholder"
      :disabled="modelValue.length >= max"
      maxlength="80"
      @keydown.enter.prevent="add"
      @keydown.188.prevent="add"
      @keydown.backspace="backspace"
      @blur="add"
    >
  </div>
</template>

<script>
// Chips for a short list of words (chronic diseases): type and press Enter (or comma) to add, x to remove.
export default {
  name: 'TagInput',
  props: {
    modelValue: { type: Array, default: () => [] },
    placeholder: { type: String, default: '' },
    max: { type: Number, default: 20 }
  },
  emits: ['update:modelValue'],
  data() {
    return { text: '' }
  },
  methods: {
    add() {
      const value = this.text.replace(/,/g, '').trim()
      this.text = ''
      if (!value || this.modelValue.includes(value) || this.modelValue.length >= this.max) return
      this.$emit('update:modelValue', [...this.modelValue, value])
    },
    remove(index) {
      this.$emit('update:modelValue', this.modelValue.filter((_, i) => i !== index))
    },
    backspace() {
      if (!this.text && this.modelValue.length) this.remove(this.modelValue.length - 1)
    }
  }
}
</script>

<style scoped>
.tag-field {
  border: 0;
  outline: 0;
  min-width: 120px;
  background: transparent;
  color: inherit;
}
</style>