---
name: apply-guidelines
description: Check completed Superstroom changes against the project guidelines and recurring mistakes. Use before handing off or landing work, and after creating a pull request.
---

# Apply guidelines

<!-- workflow: example=apply-guidelines version=2026-12-30 -->

This checks a change against the repository's own rules. It does not replace a
general code review.

## Scope

Review the full change, including staged, unstaged, and new files. Once a pull
request exists, review its whole diff against the base branch.

## Checklist

Check the repository guidance in [AGENTS.md](../../../AGENTS.md) and work
through the [coding guidelines](coding-guidelines.md).

For changes that affect either app's interface, work through the
[UI checklist](ui.md) in the affected views. For shared UI changes, check
both apps.

## Checks

Confirm that the relevant checks from [AGENTS.md](../../../AGENTS.md) passed.

## Report

Report each issue with its location, observed behavior, and expected behavior.
Report in chat; do not post review comments on the pull request.

When reviewing your own work, fix issues in scope, repeat the affected checks,
and push the fixes to the pull request's branch if there is one. Mention
anything you could not verify.
