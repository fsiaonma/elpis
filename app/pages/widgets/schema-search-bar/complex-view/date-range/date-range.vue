<template>
	<el-date-picker
		v-model="dtoValue"
		v-bind="schema.option"
		type="daterange"
		:range-separator="t('search.rangeSeparator')"
		:start-placeholder="schema.label + t('search.rangeStart')"
		:end-placeholder="schema.label + t('search.rangeEnd')"
		class="date-range"
	></el-date-picker>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import moment from 'moment';
import { t } from '$elpisCommon/i18n.js';

const { schemaKey, schema } = defineProps({
	schemaKey: String,
	schema: Object
});

const emit = defineEmits([ 'loaded' ]);

const dtoValue = ref([]);
const getValue = () => {
	return dtoValue.value?.length === 2 ? {
		[`${schemaKey}_start`]: moment(dtoValue.value[0]).format('YYYY-MM-DD'),
		[`${schemaKey}_end`]:moment(dtoValue.value[1]).format('YYYY-MM-DD')
	} : {}
}

const reset = () => {
	dtoValue.value = [];
}

onMounted(() => {
	reset();
	emit('loaded');
});

defineExpose({
	getValue,
	reset
});
</script>

<style lang="less" scoped></style>