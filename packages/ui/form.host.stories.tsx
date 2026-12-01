import type { Meta, StoryObj } from '@storybook/react-vite';
import { useAppForm } from './form.host';
import { Form, Paragraph } from './html/elements.web';
import { useInstanceStore, useStore } from './use-instance-store';
import { check, until } from './story-assert';

const meta: Meta = { title: 'Admin/Shared Form host' };
export default meta;
type Story = StoryObj;
export const ValidatedForm: Story = {
  render: function Render() {
    const store = useInstanceStore(() => ({ saved: '' }));
    const saved = useStore(store, state => state.saved);
    const form = useAppForm({ defaultValues: { title: '', surface: 'both', enabled: false }, onSubmit: ({ value }) => { store.setState({ saved: value.title + ':' + value.surface + ':' + value.enabled }); } });
    return <Form className="acme-admin acme-panel" onSubmit={event => { event.preventDefault(); void form.handleSubmit(); }}>
      <form.AppField name="title" validators={{ onChange: ({ value }) => value.trim() ? undefined : 'Title is required' }}>
        {field => <field.TextField label="Title" required />}
      </form.AppField>
      <form.AppField name="surface">
        {field => <field.Select label="Surface" options={[{ value: 'both', label: 'Web and app' }, { value: 'web', label: 'Web' }]} />}
      </form.AppField>
      <form.AppField name="enabled">{field => <field.Checkbox label="Enabled" />}</form.AppField>
      <form.AppForm><form.SubmitButton title="Save" /></form.AppForm>
      <Paragraph role="status">{saved}</Paragraph>
    </Form>;
  },
  play: async ({ canvasElement }) => {
    const input = canvasElement.querySelector<HTMLInputElement>('input:not([type="checkbox"])');
    check(input, 'title field exists');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    check(setter, 'native input value setter exists');
    setter.call(input, 'Home');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const button = [...canvasElement.querySelectorAll('button')].find(element => element.textContent === 'Save');
    check(button, 'submit exists');
    await until(() => !button.disabled, 'valid form can submit');
    button.click();
    await until(() => canvasElement.textContent?.includes('Home:both:false') === true, 'TanStack submits current values');
  },
};
