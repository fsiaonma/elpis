<template>
	<el-row v-if="schema && schema.properties" class="schema-form">
		<template v-for="(itemSchema, key) in schema.properties">
			<component
				v-show="itemSchema.option.visible !== false"
				ref="formComList"
				:is="FormItemConfig[itemSchema.option?.comType]?.component"
				:schemaKey="key"
				:schema="itemSchema"
				:model="model ? model[key] : undefined"
			></component>
		</template>
	</el-row>
</template>

<script setup>
import { ref, toRefs, provide } from 'vue';
import FormItemConfig from './form-item-config.js';
import Ajv from 'ajv';
const ajv = new Ajv();
provide('ajv', ajv);

const props = defineProps({
	/**
	 * schema 配置，结构如下：
	   {
				type: 'object',
				properties: {
					key: {
						...schema, // 标准 schema 配置
						type: '', // 字段类型
						label: '', // 字段的中文名
						option: {
							...eleComponentConfig, // 标准 el-component 配置
							comType: '', // 控件类型 input/selct/input-number
							required: false, // 表单项是否必填，默认 false
							visible: true, // 是否展示 (true/false)，默认为 true
							disabled: false, // 是否禁用 (true/false)，默认为 false
							default: '', // 默认值

							// comType === 'select' 时生效
							enumList: [] // 枚举列表
						}
					},
					...
				},
			}
	 */
	schema: Object,

	/**
	 * 表单数据
	 */
	model: Object
});
const { schema } = toRefs(props);

const formComList = ref([]);

// 表单校验
const validate = () => {
	return formComList.value.every(component => {
		return component.validate();
	});
}

// 获取表单值
const getValue = () => {
	return formComList.value.reduce((dtoObj, component) => {
		return {
			...dtoObj,
			...component.getValue()
		}
	}, {});
}

defineExpose({
	validate,
	getValue	
});
</script>

<style lang="less">
// 两列网格：标签列取最长标签的宽度，各行控件的起点因此对齐
// （标签各占各的宽度时，长短不一的标签会让控件错开）。
// 带上 .el-row：根节点是 el-row，要盖过它的 display: flex。
.schema-form.el-row {
	display: grid;
	grid-template-columns: max-content minmax(0, 1fr);
	align-items: center;
	row-gap: 20px;

	// 根节点不是 .form-item 的自定义控件独占一行
	> :not(.form-item) {
		grid-column: 1 / -1;
	}

	.form-item {
		// 行容器不参与布局，标签和控件直接成为网格的单元格；
		// 被隐藏的表单项带着行内的 display: none，不受影响
		display: contents;

		.item-label {
			grid-column: 1;
			margin-right: 15px;
			min-width: 70px;
			flex-wrap: nowrap;
			white-space: nowrap;
			text-align: right;
			font-size: 14px;
			color: #ffffff;

			.required {
				margin-right: 4px;
				color: #f56c6c;
				font-size: 20px;
			}
		}

		.item-value {
			grid-column: 2;

			.component {
				width: 100%;
			}
			.valid-border {
				.el-input__wrapper {
					border: 1px solid #F93F3F;
					box-shadow: 0 0 0 0 ;
				}
				.el-select__wrapper {
					border: 1px solid #F93F3F;
					box-shadow: 0 0 0 0 ;
				}
			}
		}
		// 校验提示在控件正下方
		.valid-tips {
			grid-column: 2;
			margin-top: -16px;
			line-height: 1.4;
			font-size: 12px;
			color: #F93F3F;
		}
	}
}
</style>