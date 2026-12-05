# W3C ACT test cases

Run 2026-12-05 on the ACT Rules Community test cases (https://act-rules.github.io/testcases.json), catalogue as in this commit. A case agrees when our outcome matches the expected one; on inapplicable cases, passing also agrees, since ACT only requires that nothing is flagged. Any element off the perfect value counts as a failure, as ACT judges a page by its worst element.

| Our rule | ACT rule | Scope | Agree | Expected passed | Expected failed | Expected inapplicable |
|---|---|---|---|---|---|---|
| h1.page-title | 2779a5 HTML page has non-empty title | same | 10/10 | 5/5 | 5/5 | 0/0 |
| h2.lang | b5c3f8 HTML page has lang attribute | same | 5/5 | 1/1 | 4/4 | 0/0 |
| h2.lang | bf051a HTML page lang attribute has valid language tag | same | 6/6 | 2/2 | 4/4 | 0/0 |
| h7.zoom | b4f0c3 Meta viewport allows for zoom | same | 11/11 | 3/3 | 4/4 | 4/4 |
| h7.bypass | cf77f2 Bypass Blocks of Repeated Content | same | 12/13 | 12/12 | 0/1 | 0/0 |
| l.contrast | afw4f7 Text has minimum contrast | same | 22/28 | 6/9 | 5/8 | 11/11 |
| h3.autoplay-sound | 80f0bf Audio or video element avoids automatically playing audio | same | 7/8 | 3/3 | 2/2 | 2/3 |
| h1.focus-visible | oj04fd Element in sequential focus order has visible focus | same | 9/9 | 4/4 | 1/1 | 4/4 |
| h7.tab-order | a1b64e Focusable element has no keyboard trap via standard navigation | same | 6/10 | 1/3 | 1/3 | 4/4 |
| h7.tab-order | 80af7b Focusable element has no keyboard trap | related | 9/16 | 1/6 | 4/6 | 4/4 |
| h4.same-name | b20e66 Links with identical accessible names have equivalent purpose | related | 9/21 | 2/12 | 4/6 | 3/3 |
| h6.unlabelled-fields | e086e5 Form field has non-empty accessible name | stricter | 8/17 | 3/7 | 4/7 | 1/3 |
| h6.link-purpose | aizyf1 Link is descriptive | narrower | 3/12 | 0/4 | 0/5 | 3/3 |
| h5.autocomplete | 73f2c2 Autocomplete attribute has valid value | different | 10/20 | 6/8 | 0/5 | 4/7 |
| l.text-clipped | 59br37 Zoomed text node is not clipped with CSS overflow | related | 5/14 | 0/4 | 0/5 | 5/5 |

Scope: same = the rules ask the same question; stricter, narrower, related or different = known differences, listed below.

- h7.tab-order vs a1b64e: only the keyboard-trap part of the rule; standard navigation (Tab) only.
- h7.tab-order vs 80af7b: ACT also passes a trap the page explains how to leave with other keys, which a Tab probe cannot read.
- h4.same-name vs b20e66: ours compares link destinations; ACT asks whether the purpose is equivalent.
- h6.unlabelled-fields vs e086e5: ours also requires the name to be a visible label.
- h6.link-purpose vs aizyf1: ours flags only generic link text such as "click here".
- h5.autocomplete vs 73f2c2: ours flags missing autocomplete on personal fields; ACT checks that present values are valid.
- l.text-clipped vs 59br37: ours reads a 390px phone screen; ACT zooms text to 200%.

## Disagreements

- h7.bypass on cf77f2 "Failed Example 1": expected failed, got passed; passes (https://act-rules.github.io/testcases/cf77f2/6ba1c44dcaeca3d9380aaf3406cbe26ac17f2dcf.html)
- l.contrast on afw4f7 "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/e9a5aad9a2416a190840e583fbf3d52e247843aa.html)
- l.contrast on afw4f7 "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/b84e9e1a57fce9aeba150ee3b3f9284c6a86620b.html)
- l.contrast on afw4f7 "Passed Example 7": expected passed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/0b212e48dbb2517256ee6f8235ad550ac8d5ba64.html)
- l.contrast on afw4f7 "Failed Example 2": expected failed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/76cfbf9680b3ecc83029d8eefc6e037bd5075fab.html)
- l.contrast on afw4f7 "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/11ec274fc1fdac1792436368e7ad1b25bfa50370.html)
- l.contrast on afw4f7 "Failed Example 7": expected failed, got inapplicable (https://act-rules.github.io/testcases/afw4f7/e1094dcd0697b11e6228556c7c4da9703786e3d2.html)
- h3.autoplay-sound on 80f0bf "Inapplicable Example 2": expected inapplicable, got failed; video (https://act-rules.github.io/testcases/80f0bf/6a0fc31d6bea6ceced58d1ef97713935e4fd2717.html)
- h7.tab-order on a1b64e "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/a1b64e/ba90626132a018fc6a67d46d180671b677dddafc.html)
- h7.tab-order on a1b64e "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/a1b64e/75e4f70135811d2e1f18cf87a7ad4af38dbfa2c9.html)
- h7.tab-order on a1b64e "Failed Example 2": expected failed, got passed; order: button "Button1" → button "Button2" (https://act-rules.github.io/testcases/a1b64e/7875e6fcdb270f7bb8deb00820a3a4a02f2769cf.html)
- h7.tab-order on a1b64e "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/a1b64e/e9b44a92dbc034a87e0710dd295bb2e2514e605b.html)
- h7.tab-order on 80af7b "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/80af7b/9015eb555c2ccf678793d336d7c87ba6e34b5578.html)
- h7.tab-order on 80af7b "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/80af7b/c2432e3f5989e5765df2647c28307e740b4d3b2a.html)
- h7.tab-order on 80af7b "Passed Example 4": expected passed, got failed; keyboard focus goes round 2 controls (button#btn1 "Button 1" → button#btn2 "Button 2") and never reaches the other 2; order: a#link1 "Link 1" → button#btn1 "But (https://act-rules.github.io/testcases/80af7b/9cbd326c6e3bd9cce222aeb4bdcff198148f4637.html)
- h7.tab-order on 80af7b "Passed Example 5": expected passed, got failed; keyboard focus goes round 2 controls (button#btn1 "Button 1" → button#btn2 "Button 2") and never reaches the other 2; button#btn2 "Button 2" → button#btn1 "Butt (https://act-rules.github.io/testcases/80af7b/41acf83c704b6b58127fd683ab18ce5c96d9a57d.html)
- h7.tab-order on 80af7b "Passed Example 6": expected passed, got failed; keyboard focus goes round 3 controls (button#btn1 "Button 1" → a#helpLink "How to go the next → button#btn2 "Button 2") and never reaches the other 2; order: a# (https://act-rules.github.io/testcases/80af7b/214b3486675c7154b6332b22a927ec40a1faa7f7.html)
- h7.tab-order on 80af7b "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/80af7b/f2d2d2d100e72308e0d01f2c99d78b1060924298.html)
- h7.tab-order on 80af7b "Failed Example 2": expected failed, got passed; order: button "Button1" → button "Button2" (https://act-rules.github.io/testcases/80af7b/ce578151c85ddd26c0f3cacef3b54135eab4afa3.html)
- h4.same-name on b20e66 "Passed Example 2": expected passed, got failed; "contact us" leads to 2 places: act-rules.github.io/test-assets/links-with-identical-names-serve-equivalent-purpose-b20e66, act-rules.github.io/test-assets/link (https://act-rules.github.io/testcases/b20e66/75fdbf448cf08e3306d992c2c42029e145d1f07b.html)
- h4.same-name on b20e66 "Passed Example 3": expected passed, got failed; "contact us" leads to 2 places: act-rules.github.io/test-assets/links-with-identical-names-serve-equivalent-purpose-b20e66, act-rules.github.io/test-assets/link (https://act-rules.github.io/testcases/b20e66/5113ecf0151563f327b73fda4c082c56c70c46c9.html)
- h4.same-name on b20e66 "Passed Example 4": expected passed, got failed; "contact us" leads to 2 places: act-rules.github.io/test-assets/links-with-identical-names-serve-equivalent-purpose-b20e66/about/contact.html, act-rules.github. (https://act-rules.github.io/testcases/b20e66/b1629c6f04c11a608cfe8be2a162182e13b0abc0.html)
- h4.same-name on b20e66 "Passed Example 6": expected passed, got failed; "call us" leads to 2 places: act-rules.github.io/test-assets/links-with-identical-names-serve-equivalent-purpose-b20e66/page1.html, act-rules.github.io/test-ass (https://act-rules.github.io/testcases/b20e66/29694d813953dcbb9df895c597732126e707b52b.html)
- h4.same-name on b20e66 "Passed Example 7": expected passed, got failed; "contact us" leads to 2 places: act-rules.github.io/test-assets/links-with-identical-names-serve-equivalent-purpose-b20e66/page1.html, act-rules.github.io/test- (https://act-rules.github.io/testcases/b20e66/ffd847275f8d2d4537d7f7346be39a226e33fbea.html)
- h4.same-name on b20e66 "Passed Example 9": expected passed, got inapplicable (https://act-rules.github.io/testcases/b20e66/be94c4ceecbad080994ae0b571194b3056f4ad65.html)
- h4.same-name on b20e66 "Passed Example 8": expected passed, got inapplicable (https://act-rules.github.io/testcases/b20e66/eb6d250999b0349a300b8a63afe9864924e4b3db.html)
- h4.same-name on b20e66 "Passed Example 10": expected passed, got inapplicable (https://act-rules.github.io/testcases/b20e66/8893f0d001580d36288b8375f2753ddbe3cb9e2d.html)
- h4.same-name on b20e66 "Passed Example 11": expected passed, got inapplicable (https://act-rules.github.io/testcases/b20e66/b07430cf93197d7758985a59f8051756cf635f24.html)
- h4.same-name on b20e66 "Passed Example 12": expected passed, got inapplicable (https://act-rules.github.io/testcases/b20e66/fda0d12ccb0e057cac61f4dd02b6d496feb9ccb2.html)
- h4.same-name on b20e66 "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/b20e66/7e49b921e94770de269b1b266802e99155759dac.html)
- h4.same-name on b20e66 "Failed Example 5": expected failed, got inapplicable (https://act-rules.github.io/testcases/b20e66/bfc02ad743d169fc9599f9ca299023a980f4a999.html)
- h6.unlabelled-fields on e086e5 "Passed Example 2": expected passed, got failed; input [text] aria-label "last name" (https://act-rules.github.io/testcases/e086e5/e71ccce6c5750132902bdaeccd223da5619cf2a0.html)
- h6.unlabelled-fields on e086e5 "Passed Example 5": expected passed, got inapplicable (https://act-rules.github.io/testcases/e086e5/026ffbf28c6b07d062f6e2b1839199c84f633575.html)
- h6.unlabelled-fields on e086e5 "Passed Example 6": expected passed, got inapplicable (https://act-rules.github.io/testcases/e086e5/349a744f30b0601acbf12f43a7b8443c0018d903.html)
- h6.unlabelled-fields on e086e5 "Passed Example 7": expected passed, got inapplicable (https://act-rules.github.io/testcases/e086e5/e860f8badc29cd5db9b60050f73c395a0a8de519.html)
- h6.unlabelled-fields on e086e5 "Failed Example 6": expected failed, got inapplicable (https://act-rules.github.io/testcases/e086e5/5891d23a51ac07d7b85d2b469f970637d45a6382.html)
- h6.unlabelled-fields on e086e5 "Failed Example 5": expected failed, got inapplicable (https://act-rules.github.io/testcases/e086e5/1547b7ef694cffb1d6c097c593fedcc5c4a9a18a.html)
- h6.unlabelled-fields on e086e5 "Failed Example 7": expected failed, got inapplicable (https://act-rules.github.io/testcases/e086e5/a9ff16fec8b977eb20b51b2150574b06bb81a177.html)
- h6.unlabelled-fields on e086e5 "Inapplicable Example 3": expected inapplicable, got failed; select "Volvo Saab Opel" [select-one] (https://act-rules.github.io/testcases/e086e5/09b08d811784ac228154dd08863441b11222a597.html)
- h6.unlabelled-fields on e086e5 "Inapplicable Example 2": expected inapplicable, got failed; input [text] aria-label "firstname" (https://act-rules.github.io/testcases/e086e5/8380e12e7ec9301447fc5ff381c069e7affc6c1d.html)
- h6.link-purpose on aizyf1 "Passed Example 1": expected passed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/16d451321559dc35b8c33f0d21b2c7f49175914e.html)
- h6.link-purpose on aizyf1 "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/3e58cd4827d3f80b974af2bdd34f22a137db6c86.html)
- h6.link-purpose on aizyf1 "Passed Example 4": expected passed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/515a82f230ab2c1c1d56b60adf92697c80bc25e5.html)
- h6.link-purpose on aizyf1 "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/b77c97dc01d0cd1fcaaaeb2459f805e8e791cafb.html)
- h6.link-purpose on aizyf1 "Failed Example 1": expected failed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/7155e250f35ee0a290bcf273b5a3ad8a366065ec.html)
- h6.link-purpose on aizyf1 "Failed Example 4": expected failed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/1c577f9a1335ead326261aefaa8064f8cc6d240e.html)
- h6.link-purpose on aizyf1 "Failed Example 2": expected failed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/4301e64721f3b157fc0859e4887989d476068d86.html)
- h6.link-purpose on aizyf1 "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/1221f291a8a94b85a514f743647f3d7f818bef5b.html)
- h6.link-purpose on aizyf1 "Failed Example 5": expected failed, got inapplicable (https://act-rules.github.io/testcases/aizyf1/48cbc84f4c020393cfb56fd53337827278b2d528.html)
- h5.autocomplete on 73f2c2 "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/73f2c2/66da8770dec02a107d406407c4fab3ed5830464f.html)
- h5.autocomplete on 73f2c2 "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/73f2c2/4c964f038f3006fb1937270c2d2a92fa977f8312.html)
- h5.autocomplete on 73f2c2 "Failed Example 1": expected failed, got passed (https://act-rules.github.io/testcases/73f2c2/6243ece20495552d4455d286334289e5d14482a5.html)
- h5.autocomplete on 73f2c2 "Failed Example 3": expected failed, got passed (https://act-rules.github.io/testcases/73f2c2/29257085a49ae65e15b1c503ec77b041891a530a.html)
- h5.autocomplete on 73f2c2 "Failed Example 2": expected failed, got inapplicable (https://act-rules.github.io/testcases/73f2c2/330eee3fc19acb858bd16eed5ec809044353f3b4.html)
- h5.autocomplete on 73f2c2 "Failed Example 5": expected failed, got passed (https://act-rules.github.io/testcases/73f2c2/559b03ee843956cf02c96172002b5750f075183f.html)
- h5.autocomplete on 73f2c2 "Failed Example 4": expected failed, got passed (https://act-rules.github.io/testcases/73f2c2/ae3de698292f1b82be69fad21f25ac6ab5b6b8df.html)
- h5.autocomplete on 73f2c2 "Inapplicable Example 2": expected inapplicable, got failed; input [text] autocomplete=  (https://act-rules.github.io/testcases/73f2c2/b2b6c61cf75375cfdf3dd17b461c96ff9c5ee923.html)
- h5.autocomplete on 73f2c2 "Inapplicable Example 1": expected inapplicable, got failed; input [text] autocomplete= (https://act-rules.github.io/testcases/73f2c2/117f1586b6ac5d4df8f485b2e452293593d166b0.html)
- h5.autocomplete on 73f2c2 "Inapplicable Example 7": expected inapplicable, got failed; input [text] autocomplete=off (https://act-rules.github.io/testcases/73f2c2/4c09ccf6cbd5b6729e7ace06d68de935befc0b1b.html)
- l.text-clipped on 59br37 "Passed Example 1": expected passed, got inapplicable (https://act-rules.github.io/testcases/59br37/0b144da5835b8f44b8733ab34b5da6b77ec4235b.html)
- l.text-clipped on 59br37 "Passed Example 2": expected passed, got inapplicable (https://act-rules.github.io/testcases/59br37/e83b0416156f7d31d564f1c3a4a5e1eab683280a.html)
- l.text-clipped on 59br37 "Passed Example 3": expected passed, got inapplicable (https://act-rules.github.io/testcases/59br37/a8473bbdd1332f9265e6f14bf9311406b530120c.html)
- l.text-clipped on 59br37 "Passed Example 4": expected passed, got inapplicable (https://act-rules.github.io/testcases/59br37/574400ce6b2d062780b7044a728727203bc9574e.html)
- l.text-clipped on 59br37 "Failed Example 1": expected failed, got inapplicable (https://act-rules.github.io/testcases/59br37/a31c043aa6948beb73ef2453cb103d177be03a48.html)
- l.text-clipped on 59br37 "Failed Example 2": expected failed, got inapplicable (https://act-rules.github.io/testcases/59br37/d8cabd702d361c095199b81eb015318b9aa0c906.html)
- l.text-clipped on 59br37 "Failed Example 3": expected failed, got inapplicable (https://act-rules.github.io/testcases/59br37/0413dfd271c1fba476c3e73d82f8d79a75c7300f.html)
- l.text-clipped on 59br37 "Failed Example 5": expected failed, got inapplicable (https://act-rules.github.io/testcases/59br37/162a0171223f6d0120a57f9d82459853db0f1a1b.html)
- l.text-clipped on 59br37 "Failed Example 4": expected failed, got inapplicable (https://act-rules.github.io/testcases/59br37/eb8ec44eca314d04b8b14bd014ddd2462ededcc1.html)
