<template>
	<el-row type="flex" align="middle" class="form-item">
		<!-- label -->
		<el-row class="item-label" justify="end">
			<el-row
				v-if="schema.option?.required"
				type="flex"
				class="required"
			>*</el-row>
			{{schema.label}}
		</el-row>
		<!-- value -->
		<el-row class="item-value">
			<el-input
				v-model="dtoValue"
				v-bind="schema.option"
				:placeholder="placeholder"
				class="component"
				:class="validTips ? 'valid-border' : ''"
				@focus="onFocus"
				@blur="onBlur"
			></el-input>
		</el-row>
		<!-- 错误信息 -->
		<el-row v-if="validTips" class="valid-tips">
			{{ validTips }}
		</el-row>
	</el-row>
</template>

<script setup>
import { ref, toRefs, watch, inject, onMounted } from 'vue';
import { t } from '$elpisCommon/i18n.js';
const ajv = inject('ajv');

const props = defineProps({
	schemaKey: String,
	schema: Object,
	model: String
});
const { schemaKey, schema } = props;
const { model } = toRefs(props);  

const name = ref('input');
const dtoValue = ref();
const placeholder = ref('');
const validTips = ref(null);

const initData = () => {
	dtoValue.value = model.value ?? schema.option?.default;
	validTips.value = null;

	const { 
		minLength,
		maxLength,
		pattern
	} = schema;

	const ruleList = [];
	if (schema.option?.placeholder) {
		ruleList.push(schema.option.placeholder);
	}
	if (minLength) {
		ruleList.push(t('form.minLength', { value: minLength }));
	}
	if (maxLength) {
		ruleList.push(t('form.maxLength', { value: maxLength }));
	}
	if (pattern) {
		ruleList.push(t('form.pattern', { value: pattern }));
	}
	placeholder.value = ruleList.join('|');	
}

onMounted(() => {
	initData();
});

watch([ model, schema ], () => {
	initData();
}, { deep: true });

const validate = () => {
	validTips.value = null;

	const { type } = schema;

	// 校验是否必填
	if (schema.option?.required && !dtoValue.value) {
		validTips.value = t('valid.required');
		return false;
	}

	// ajv 校验 schema
	if (dtoValue.value) {
		const validate = ajv.compile(schema);
		const valid = validate(dtoValue.value);
		if (!valid && validate.errors && validate.errors[0]) {
			const { keyword, params } = validate.errors[0];
			if (keyword === 'type') {
				validTips.value = t('valid.type', { type });
			} else if (keyword === 'maxLength') {
				validTips.value = t('valid.maxLength', { limit: params.limit });
			} else if (keyword === 'minLength') {
				validTips.value = t('valid.minLength', { limit: params.limit });
			} else if (keyword === 'pattern') {
				validTips.value = t('valid.pattern');
			} else {
				console.log(validate.errors[0]);
				validTips.value = t('valid.invalid');
			}
			return false;
		}
	}

	return true;
}

const getValue = () => {
	return dtoValue.value !== undefined ? {
		[schemaKey]: dtoValue.value
	} : {}
}

const onFocus = () => {
	validTips.value = null;
}

const onBlur = () => {
	validate();
}

defineExpose({
	name,
	validate,
	getValue
});
</script>

<style lang="less" scoped></style>