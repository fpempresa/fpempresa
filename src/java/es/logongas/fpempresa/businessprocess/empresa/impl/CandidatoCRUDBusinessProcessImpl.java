/**
 * FPempresa Copyright (C) 2020 Lorenzo González
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public License as published by the Free Software Foundation, either version 3 of
 * the License, or (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
 * Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License along with this program. If not, see
 * <http://www.gnu.org/licenses/>.
 */



package es.logongas.fpempresa.businessprocess.empresa.impl;

import es.logongas.fpempresa.businessprocess.empresa.CandidatoCRUDBusinessProcess;
import es.logongas.fpempresa.modelo.comun.usuario.Usuario;
import es.logongas.fpempresa.modelo.empresa.Candidato;
import es.logongas.fpempresa.security.authorization.annotations.ACE;
import es.logongas.fpempresa.security.authorization.annotations.ACEType;
import es.logongas.fpempresa.service.comun.usuario.UsuarioCRUDService;
import es.logongas.fpempresa.service.empresa.CandidatoCRUDService;
import es.logongas.ix3.businessprocess.impl.CRUDBusinessProcessImpl;
import es.logongas.fpempresa.security.authorization.annotations.PreAuthorization;
import es.logongas.ix3.core.BusinessException;
import es.logongas.ix3.core.Page;
import es.logongas.fpempresa.service.notification.Notification;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;
import org.springframework.beans.factory.annotation.Autowired;

/**
 *
 * @author logongas
 */
public class CandidatoCRUDBusinessProcessImpl extends CRUDBusinessProcessImpl<Candidato, Integer> implements CandidatoCRUDBusinessProcess {

    private static final Logger logException = LogManager.getLogger(Exception.class);

    @Autowired
    Notification notification;

    @Override
    public byte[] getFotoCandidato(FotoCandidatoArguments fotoCandidatoArguments) throws BusinessException {
        return fotoCandidatoArguments.candidato.getUsuario().getFoto();
    }

    @Override
    public Page<Candidato> getCandidatosOferta(GetCandidatosOfertaArguments getCandidatosOfertaArguments) throws BusinessException {
        CandidatoCRUDService candidatoCRUDService = (CandidatoCRUDService) serviceFactory.getService(Candidato.class);
        return candidatoCRUDService.getCandidatosOferta(getCandidatosOfertaArguments.dataSession, getCandidatosOfertaArguments.oferta, getCandidatosOfertaArguments.ocultarRechazados, getCandidatosOfertaArguments.certificados, getCandidatosOfertaArguments.maxAnyoTitulo, getCandidatosOfertaArguments.pageRequest);
    }

    @Override
    public long getNumCandidatosOferta(GetNumCandidatosOferta getNumCandidatosOferta) throws BusinessException {
        CandidatoCRUDService candidatoCRUDService = (CandidatoCRUDService) serviceFactory.getService(Candidato.class);

        return candidatoCRUDService.getNumCandidatosOferta(getNumCandidatosOferta.dataSession, getNumCandidatosOferta.oferta);
    }
    
    @Override
    public Candidato insert(InsertArguments<Candidato> insertArguments) throws BusinessException {
        Candidato Candidato = super.insert(insertArguments);
        CandidatoCRUDService CandidatoCRUDService = (CandidatoCRUDService) serviceFactory.getService(Candidato.class);
        try {
            CandidatoCRUDService.notificarAEmpresaInscritoCandidato(insertArguments.dataSession, Candidato);
        } catch (Exception | LinkageError ex) {
            //La inscripción ya está guardada, así que no debe fallar porque no se haya podido notificar
            fallaNotificacion("No ha sido posible notificar a la empresa la inscripción del candidato:" + Candidato.getIdCandidato(), ex);
        }
        return Candidato;
    }

    @Override
    public boolean delete(DeleteArguments<Candidato> deleteArguments) throws BusinessException {
        
        CandidatoCRUDService candidatoCRUDService = (CandidatoCRUDService) serviceFactory.getService(Candidato.class);
        try {
            candidatoCRUDService.notificarAEmpresaDesinscritoCandidato(deleteArguments.dataSession, deleteArguments.entity);
        } catch (Exception | LinkageError ex) {
            //Se debe poder desinscribir aunque no se haya podido notificar
            fallaNotificacion("No ha sido posible notificar a la empresa la desinscripción del candidato:" + deleteArguments.entity.getIdCandidato(), ex);
        }
        
        boolean resultado = super.delete(deleteArguments);

        return resultado;
    }

    @Override
    @PreAuthorization(acl={@ACE(aceType=ACEType.Allow, groupLogin = "GEmpresas",conditionalExpression = "arguments.candidato.oferta.empresa.idEmpresa==identity.empresa.idEmpresa")})
    public byte[] getCurriculumCandidato(CurriculumCandidatoArguments curriculumCandidatoArguments) throws BusinessException {
        UsuarioCRUDService usuarioCRUDService = (UsuarioCRUDService) serviceFactory.getService(Usuario.class);
        
        return usuarioCRUDService.getCurriculum(curriculumCandidatoArguments.dataSession, curriculumCandidatoArguments.candidato.getUsuario());        
    }

    private void fallaNotificacion(String msg, Throwable throwable) {
        logException.error(msg, throwable);
        try {
            notification.exceptionToAdministrador("Falló la notificación a la empresa", msg, throwable);
        } catch (Exception ex) {
            logException.error("Fallo la notificación:"+msg, ex);
        }
    }
    
}
