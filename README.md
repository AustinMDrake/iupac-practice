# IUPAC Nomenclature Practice

A free, browser-based tool for practicing the IUPAC names of organic molecules. It draws a random molecule built from the functional groups you pick, then checks the name you type.

**Open the tool:** https://austinmdrake.github.io/iupac-practice/

## Found a problem?

- **Easiest:** in the tool, click **Report a problem** (top right), or the **Report it** link under an answer. You don't need an account, and the details are attached for you.
- **Have a GitHub account?** You can [open an issue](https://github.com/AustinMDrake/iupac-practice/issues/new/choose) instead. Issues here are public, so please leave out your name and student ID.

## For the maintainer

- The whole tool is one file, `index.html`, served by GitHub Pages.
- Problem reports go through a small Google Apps Script that emails them to you and can also file them as GitHub issues. The button stays hidden until `REPORT_ENDPOINT` in `index.html` is filled in. Setup steps: [`bug-report-relay/SETUP.md`](bug-report-relay/SETUP.md).
- Built-in self-tests: open the tool with `?selftest` at the end of the address and check the browser console.
