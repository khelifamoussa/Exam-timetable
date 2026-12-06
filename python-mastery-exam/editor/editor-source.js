import {basicSetup} from 'codemirror';
import {python} from '@codemirror/lang-python';
import {oneDark} from '@codemirror/theme-one-dark';
import {autocompletion} from '@codemirror/autocomplete';
import {indentWithTab} from '@codemirror/commands';
import {indentUnit} from '@codemirror/language';
import {Compartment, StateEffect, StateField} from '@codemirror/state';
import {Decoration, EditorView, keymap} from '@codemirror/view';

const highlightError = StateEffect.define();
const errorLine = StateField.define({
  create: () => Decoration.none,
  update(value, transaction) {
    value=value.map(transaction.changes);
    for (const effect of transaction.effects) {
      if (!effect.is(highlightError)) continue;
      const line=effect.value;
      value=line && line<=transaction.state.doc.lines ? Decoration.set(
        Decoration.line({class:'python-error-line'}).range(transaction.state.doc.line(line).from),
      ) : Decoration.none;
    }
    return value;
  },
  provide: field => EditorView.decorations.from(field),
});

export function createEditor(parent, code, onChange, allowCompletion) {
  const theme=new Compartment();
  const view=new EditorView({
    doc:code, parent,
    extensions:[basicSetup,python(),allowCompletion?[]:autocompletion({activateOnTyping:false,override:[]}),theme.of(oneDark),indentUnit.of('    '),keymap.of([indentWithTab]),
      EditorView.contentAttributes.of({'aria-label':'Python code','dir':'ltr','spellcheck':'false'}),
      errorLine,EditorView.updateListener.of(update=>{
        if (update.docChanged) onChange(update.state.doc.toString());
      }),
    ],
  });
  return {
    destroy:()=>view.destroy(),
    theme:dark=>view.dispatch({effects:theme.reconfigure(dark?oneDark:[])}),
    error:line=>view.dispatch({effects:highlightError.of(line)}),
  };
}
