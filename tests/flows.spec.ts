import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function outage(p: Page) {
  await btn(p, 'Report disruption').click()
  await p.getByRole('switch', { name: 'Lift A out of service' }).click()
  await btn(p, 'Apply changes').click()
  await btn(p, 'Find replacement rooms').click()
}
async function audit(p: Page) {
  const r = await new AxeBuilder({ page: p })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(
    r.violations.map((v) => [v.id, v.nodes.map((n) => n.target + ' ' + n.failureSummary).slice(0, 2)]),
  ).toEqual([])
}
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('All rooms accessible')).toBeVisible()
})
test('two plans, approval, download, notices, reset and print', async ({ page: p, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await outage(p)
  await btn(p, 'Alternative · 90 students').click()
  await expect(p.getByText('Engineering Drawing', { exact: true }).first()).toBeVisible()
  await btn(p, 'Best fit · 75 students').click()
  const [file] = await Promise.all([p.waitForEvent('download'), btn(p, 'Save summary').click()])
  expect(file.suggestedFilename()).toContain('13')
  await p.emulateMedia({ media: 'print' })
  await p.pdf({ path: 'test-results/plan.pdf' })
  await p.emulateMedia({ media: 'screen' })
  await btn(p, 'Review changes').click()
  await expect(btn(p, 'Approve plan')).toBeDisabled()
  for (const check of await p.getByRole('checkbox').all()) await check.check()
  await btn(p, 'Approve plan').click()
  await btn(p, 'Copy notice').click()
  await expect(p.getByText('Copied to clipboard.')).toBeVisible()
  expect(await p.evaluate(() => navigator.clipboard.readText())).toContain('Computer Lab')
  await p.getByRole('dialog').getByRole('combobox').selectOption('1')
  await expect(p.getByRole('textbox')).toHaveValue(/Scientific Writing.*AA 101/)
  await btn(p, 'Done').click()
  await expect(p.getByText('Plan approved', { exact: true })).toBeVisible()
  await btn(p, '16:00').click()
  await expect(btn(p, 'View notices')).toHaveCount(0)
  await btn(p, 'Reset simulation').click()
  await p.getByRole('dialog').getByText('Reset simulation').last().click()
  await expect(p.getByText('All rooms accessible')).toBeVisible()
})
test('mobile shortage, trial, room request fallback', async ({ page: p }) => {
  await p.setViewportSize({ width: 375, height: 810 })
  await btn(p, '16:00').click()
  await outage(p)
  await expect(p.getByText('25 seats', { exact: true })).toBeVisible()
  await btn(p, 'Check capacity').click()
  await expect(p.getByText(/24 seats cannot/)).toBeVisible()
  await p.getByRole('spinbutton').fill('25')
  await btn(p, 'Check capacity').click()
  await expect(p.getByText(/25 seats work/)).toBeVisible()
  await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }))
  await btn(p, 'Copy room request').click()
  await expect(p.getByText(/Text selected/)).toBeVisible()
  await expect(btn(p, 'Approve plan')).toHaveCount(0)
  expect(await p.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(375)
})
test('search, map, edit permissions, verify and recover', async ({ page: p }) => {
  await p.getByRole('searchbox').fill('Fluid')
  await expect(p.locator('tbody tr')).toHaveCount(1)
  await btn(p, 'Expand map').click()
  await p.getByRole('dialog').getByRole('button', { name: 'List', exact: true }).click()
  await p.keyboard.press('Escape')
  await outage(p)
  await p.keyboard.press('Escape')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await p.getByRole('searchbox').fill('')
  await p.locator('tbody').getByRole('button', { name: 'Computer Lab room details' }).click()
  await p.getByLabel('Teaching permission').selectOption('Unknown')
  await btn(p, 'Save changes').click()
  await btn(p, 'Find replacement rooms').click()
  await expect(p.getByText('Verification needed', { exact: true })).toBeVisible()
  await p
    .getByRole('dialog')
    .getByRole('button', { name: /Computer Lab/ })
    .click()
  await p.getByLabel('Teaching permission').selectOption('Yes')
  await btn(p, 'Save changes').click()
  await btn(p, 'Edit disruption').click()
  await p.getByRole('switch', { name: 'Backup ramp available' }).click()
  await btn(p, 'Apply changes').click()
  await expect(p.getByText('Backup route active')).toBeVisible()
})
test('automated accessibility checks', async ({ page: p }) => {
  await audit(p)
  await outage(p)
  await expect(btn(p, 'Review changes')).toBeVisible()
  await audit(p)
})
test('keyboard, alternate access and closure at narrow widths', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 750 })
  await btn(p, 'Report disruption').focus()
  await p.keyboard.press('Enter')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Space')
  await expect(p.getByRole('switch', { name: 'Lift A out of service' })).toHaveAttribute(
    'aria-checked',
    'true',
  )
  await p.keyboard.press('Tab')
  await p.keyboard.press('Space')
  await p.getByLabel('BB 203', { exact: true }).check()
  await btn(p, 'Apply changes').press('Enter')
  await btn(p, 'Find replacement rooms').press('Enter')
  await btn(p, 'Review changes').press('Enter')
  await audit(p)
  for (const cb of await p.getByRole('checkbox').all()) await cb.press('Space')
  await btn(p, 'Approve plan').press('Enter')
  await expect(btn(p, 'Copy notice')).toBeVisible()
  await audit(p)
  await p.keyboard.press('Escape')
  await btn(p, 'Activity log').click()
  await expect(p.getByText(/Approved 2 moves/)).toBeVisible()
})
test('solver interruption and retry', async ({ page: p }) => {
  await p.evaluate(() => {
    const real = window.Worker
    let first = true
    window.Worker = class extends real {
      postMessage(...args: any[]) {
        if (first) {
          first = false
          this.dispatchEvent(new ErrorEvent('error'))
          return
        }
        super.postMessage(args[0])
      }
    }
  })
  await outage(p)
  await btn(p, 'Retry').click()
  await expect(btn(p, 'Review changes')).toBeVisible()
})
