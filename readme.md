# Ctrl 选词互译 Userscript

文件：`ctrl-select-translate.user.js`

## 功能

- 按住 `Ctrl` 并在网页上选中文字，自动触发翻译。
- 原文包含中文时翻译成英文；原文为英文时翻译成中文。
- 翻译结果显示在页面右上角浮层。
- 浮层里有 `🔊 发音` 按钮，点击可朗读翻译结果。

## 安装

1. 安装 Tampermonkey 或 Violentmonkey。
2. 新建脚本，把 `ctrl-select-translate.user.js` 全部内容粘贴进去。
3. 保存并启用脚本。

## 使用

1. 打开任意网页。
2. 按住 `Ctrl` 后用鼠标选中一段文字。
3. 右上角会显示翻译结果。
4. 点击 `🔊 发音` 按钮播放读音。

## 说明

- 翻译接口使用公开端点：`translate.googleapis.com`。
- 若接口访问受限，可替换为其他公开翻译接口。
