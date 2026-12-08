const path = require('path');

// 框架目录下的一个文件，用作「从框架出发」解析依赖时的起点
const frameworkImporter = path.resolve(__dirname, '../../pages/boot.js');

/** 是否为包名写法（不是相对路径、绝对路径、别名或虚拟模块） */
function isBareImport(source) {
	return /^(@[\w.-]+\/)?[a-zA-Z][\w.-]*(\/.*)?$/.test(source);
}

/**
 * 业务页面引用框架自带的依赖（vue-router、pinia、element-plus 等）时，
 * 如果从业务仓出发找不到这个包，就改从框架目录出发再找一次。
 *
 * 正常 npm install 时这些包会被提升到业务仓的 node_modules，不会走到这里；
 * npm link 等没有提升的安装方式下，它们只存在于框架自己的 node_modules 中。
 * 业务仓自己能找到的包不受影响。
 */
module.exports = function elpisDepsFallbackPlugin() {
	return {
		name: 'elpis-deps-fallback',
		async resolveId(source, importer, options) {
			if (!importer || !isBareImport(source)) {
				return null;
			}

			const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
			if (resolved) {
				return resolved;
			}

			return this.resolve(source, frameworkImporter, { ...options, skipSelf: true });
		}
	};
};

module.exports.isBareImport = isBareImport;
