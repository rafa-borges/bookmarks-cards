# Safari Support

Safari is currently **not supported**.

Safari Web Extensions do not support core Chrome extension APIs required by **Bookmarks Cards** (notably `bookmarks` and `sessions`, as well as Chrome-specific `_favicon` and Tabs Split View APIs).

## Reference (if Safari adds API support in the future)

- Apple conversion docs: https://developer.apple.com/documentation/safariservices/safari_web_extensions/converting_a_web_extension_for_safari
- Build the extension with `pnpm build`
- From the project root folder, run `xcrun safari-web-extension-converter ./.output/chrome-mv3 --project-location ./safari`
