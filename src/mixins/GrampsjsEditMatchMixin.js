import {html} from 'lit'
import '@material/web/iconbutton/icon-button.js'
import '@material/web/icon/icon.js'

import '../components/GrampsjsConnectedDnaMatchTable.js'
import '../components/GrampsjsTooltip.js'
import '../components/GrampsjsHelpButton.js'
import {fireEvent} from '../util.js'
import {hasSummaryValues, matchSummaryValues} from '../dnaMatch.js'

export const GrampsjsEditMatchMixin = superClass =>
  class extends superClass {
    static get properties() {
      return {
        data: {type: Object},
        isFormValid: {type: Boolean},
        _parsedDataOk: {type: Boolean},
        // Documentation page linked from the heading, if any
        helpPath: {type: String},
        // The figures of a match whose company publishes no segment data
        summary: {type: Object},
      }
    }

    constructor() {
      super()
      this.data = {}
      this.helpPath = ''
      this.isFormValid = false
      this._parsedDataOk = false
      this.summary = {}
    }

    // The summary starts from the saved match and keeps what is typed
    willUpdate(changed) {
      super.willUpdate?.(changed)
      if (changed.has('data') && !this._summaryTouched) {
        this.summary = matchSummaryValues(this.data)
      }
    }

    renderSummaryEditor() {
      return html`
        <h4 class="label">${this._('Shared DNA')}</h4>
        <p class="hint">
          ${this._(
            'For a match from a company that publishes no segment data, such as AncestryDNA, enter the figures it reports.'
          )}
        </p>
        <div class="summary-fields">
          <md-outlined-text-field
            type="number"
            min="0"
            step="0.1"
            id="summary-shared-cm"
            label="${this._('Shared DNA')} (cM)"
            value="${this.summary.shared_cm ?? ''}"
            @input="${e => this._handleSummaryInput('shared_cm', e)}"
          ></md-outlined-text-field>
          <md-outlined-text-field
            type="number"
            min="0"
            step="1"
            id="summary-num-segments"
            label="${this._('Shared Segments')}"
            value="${this.summary.num_segments ?? ''}"
            @input="${e => this._handleSummaryInput('num_segments', e)}"
          ></md-outlined-text-field>
          <md-outlined-text-field
            type="number"
            min="0"
            step="0.1"
            id="summary-largest-cm"
            label="${this._('Largest Segment')} (cM)"
            value="${this.summary.largest_cm ?? ''}"
            @input="${e => this._handleSummaryInput('largest_cm', e)}"
          ></md-outlined-text-field>
          <md-outlined-text-field
            type="text"
            id="summary-cluster"
            label="${this._('Cluster')}"
            value="${this.summary.cluster ?? ''}"
            @input="${e => this._handleSummaryInput('cluster', e)}"
          ></md-outlined-text-field>
        </div>
      `
    }

    _handleSummaryInput(field, e) {
      const raw = e.target.value.trim()
      let value = null
      if (raw !== '') {
        value = field === 'cluster' ? raw : Number(raw)
        if (field !== 'cluster' && (!Number.isFinite(value) || value <= 0)) {
          value = null
        }
      }
      this._summaryTouched = true
      this.summary = {...this.summary, [field]: value}
      // the dialog saves this.data, so the figures travel with it
      this.data = {...this.data, summary: this.summary}
      this.checkFormValidity()
    }

    renderEditor() {
      return html`
        <h4 class="label">
          ${this._('Raw match data')}
          ${this.helpPath
            ? html`<grampsjs-help-button
                path="${this.helpPath}"
                .appState="${this.appState}"
              ></grampsjs-help-button>`
            : ''}
        </h4>
        <p>
          <md-outlined-text-field
            type="textarea"
            rows="5"
            id="match-data"
            placeholder="${this._('Paste text or drop a file here')}"
            @input="${this._handleRawData}"
            value="${this.data.raw_data?.[0] || ''}"
            @dragenter="${this._handleDragEnter}"
            @dragleave="${this._handleDragLeave}"
            @drop="${this._handleDrop}"
          >
          </md-outlined-text-field>
        </p>
      `
    }

    _handleDragEnter(e) {
      e.preventDefault()
      const textField = this.shadowRoot.querySelector('#match-data')
      if (textField) {
        textField.classList.add('drag-hover')
      }
    }

    _handleDragLeave(e) {
      e.preventDefault()
      this._handleRemoveDragHover()
    }

    _handleRemoveDragHover() {
      const textField = this.shadowRoot.querySelector('#match-data')
      if (textField) {
        textField.classList.remove('drag-hover')
      }
    }

    _handleDrop(e) {
      e.preventDefault()
      e.stopPropagation()
      this._handleRemoveDragHover()
      if (e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0]
        const reader = new FileReader()
        reader.onload = event => {
          this.data.raw_data = [event.target.result]
          this.requestUpdate()
        }
        reader.readAsText(file)
        reader.onloadend = () => {
          const textField = this.shadowRoot.querySelector('#match-data')
          if (textField) {
            textField.value += this.data.raw_data[0]
            fireEvent(textField, 'input')
          }
        }
      } else if (e.dataTransfer.items.length > 0) {
        const text = e.dataTransfer.getData('text')
        if (text) {
          this.data.raw_data = [text]
          this.requestUpdate()
          const textField = this.shadowRoot.querySelector('#match-data')
          if (textField) {
            textField.value += text
            fireEvent(textField, 'input')
          }
        }
      }
    }

    renderPreview() {
      return html` <h4 class="label">${this._('Preview')}</h4>
        ${this.data.raw_data?.[0]
          ? html`
              <grampsjs-connected-dna-match-table
                .postData="${{string: this.data.raw_data?.[0]}}"
                .appState="${this.appState}"
                @connected-component:updated="${e =>
                  this._handleMatchTableUpdated(e)}"
              ></grampsjs-connected-dna-match-table>
            `
          : html`<p>
              ${this._(
                'Paste the raw data in the field above to see the preview.'
              )}
            </p>`}`
    }

    _handleMatchTableUpdated(event) {
      const data = event.detail?.data?.data
      if (data && data.length) {
        this._parsedDataOk = true
      } else {
        this._parsedDataOk = false
      }
      this.checkFormValidity()
    }

    // A match needs people and something to record: either segment data that
    // parses, or the figures of a company that publishes none.
    checkFormValidity() {
      const hasSegments = !!this.data.raw_data?.[0] && this._parsedDataOk
      const rawIsBad = !!this.data.raw_data?.[0] && !this._parsedDataOk
      this.isFormValid =
        !!this.data.source_handle &&
        !!this.data.target_handle &&
        this.data.source_handle !== this.data.target_handle &&
        !rawIsBad &&
        (hasSegments || hasSummaryValues(this.summary))
    }

    _handleRawData() {
      const el = this.shadowRoot.querySelector('md-outlined-text-field')
      if (el !== null) {
        fireEvent(el, 'formdata:changed', {data: el.value.trim()})
      }
    }
  }
